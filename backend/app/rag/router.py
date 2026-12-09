"""FastAPI router for RAG Explorer and curriculum knowledge retrieval."""

from __future__ import annotations

import logging
import time
from typing import Any, Dict, List, Optional
from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel, Field

from app.auth.dependencies import get_current_user
from app.rag.hybrid_retrieval import hybrid_retrieve, _keyword_search, search_glossary
from app.ai.embeddings.factory import get_embedding_provider
from app.core.config import get_settings

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/rag", tags=["rag"])


class RAGExploreRequest(BaseModel):
    query: str = Field(..., min_length=2, max_length=500, description="Search query or curriculum concept")
    material_id: Optional[str] = Field(None, description="Optional filter by learning material ID")
    competency_code: Optional[str] = Field(None, description="Optional filter by competency code")
    top_k: int = Field(5, ge=1, le=20, description="Maximum number of passages to return")
    search_mode: str = Field("hybrid", description="Search mode: 'hybrid', 'keyword', or 'vector'")


class RAGPassage(BaseModel):
    chunk_id: str
    material_id: Optional[str] = None
    material_title: str
    page_number: Optional[int] = None
    section: Optional[str] = None
    text: str
    score: float
    match_type: str  # "Hybrid RRF", "Vector Cosine", "Text Keyword", "Glossary"
    token_count: Optional[int] = None


class RAGExploreResponse(BaseModel):
    query: str
    passages: List[RAGPassage]
    total_evaluated: int
    retrieval_ms: float
    search_mode_used: str
    llm_context_preview: str


@router.post("/explore", response_model=RAGExploreResponse)
def explore_rag_knowledge(
    payload: RAGExploreRequest,
    request: Request,
    current_user: dict = Depends(get_current_user),
) -> RAGExploreResponse:
    """
    Search across indexed learning materials and curriculum chunks.
    Returns scored passages, source material metadata, page numbers, match types,
    and a preview of the exact augmented prompt context assembled for the LLM.
    """
    t0 = time.perf_counter()
    database = getattr(request.app.state, "database", None)
    if database is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database is unavailable",
        )

    settings = getattr(request.app.state, "settings", None) or get_settings()
    embedding_provider = get_embedding_provider(settings)

    # 1. Search glossary first
    glossary_hits = []
    try:
        glossary_hits = search_glossary(database, payload.query, limit=2)
    except Exception:
        pass

    # 2. Search chunks according to mode
    passages: List[RAGPassage] = []
    seen_ids = set()

    # Material titles cache
    materials_cache: Dict[str, str] = {}

    def get_material_title(mat_id: Optional[str]) -> str:
        if not mat_id:
            return "General Curriculum Reference"
        if mat_id in materials_cache:
            return materials_cache[mat_id]
        title = "National Learning Material"
        try:
            m_oid = ObjectId(mat_id) if ObjectId.is_valid(mat_id) else None
            q = {"_id": m_oid} if m_oid else {"_id": mat_id}
            doc = database.learning_materials.find_one(q, {"original_filename": 1, "filename": 1})
            if doc:
                title = doc.get("original_filename") or doc.get("filename") or title
        except Exception:
            pass
        materials_cache[mat_id] = title
        return title

    # Add glossary hits
    for g_chunk, g_score in glossary_hits:
        cid = str(getattr(g_chunk, "id", ""))
        seen_ids.add(cid)
        meta = getattr(g_chunk, "metadata", {}) or {}
        passages.append(
            RAGPassage(
                chunk_id=cid,
                material_id=None,
                material_title="National Statistical Glossary",
                page_number=meta.get("page_number"),
                section=meta.get("section") or "Glossary Definition",
                text=getattr(g_chunk, "text", ""),
                score=round(float(g_score), 4),
                match_type="Glossary Match",
                token_count=meta.get("token_count", len(getattr(g_chunk, "text", "").split())),
            )
        )

    # Hybrid / Keyword / Vector search
    if payload.search_mode.lower() == "keyword":
        keyword_chunks = _keyword_search(
            database=database,
            query=payload.query,
            limit=payload.top_k,
            material_id=payload.material_id,
            competency_code=payload.competency_code,
        )
        for i, c in enumerate(keyword_chunks):
            cid = str(getattr(c, "id", ""))
            if cid in seen_ids:
                continue
            seen_ids.add(cid)
            meta = getattr(c, "metadata", {}) or {}
            mat_id = getattr(c, "material_id", None)
            passages.append(
                RAGPassage(
                    chunk_id=cid,
                    material_id=mat_id,
                    material_title=get_material_title(mat_id),
                    page_number=meta.get("page_number") or meta.get("page"),
                    section=meta.get("section") or meta.get("heading") or f"Chunk #{meta.get('sequence', i+1)}",
                    text=getattr(c, "text", ""),
                    score=round(1.0 / (1.0 + i), 4),
                    match_type="Keyword Match",
                    token_count=meta.get("token_count", len(getattr(c, "text", "").split())),
                )
            )
    else:
        # Default: Hybrid RRF
        hybrid_results = hybrid_retrieve(
            database=database,
            query=payload.query,
            embedding_provider=embedding_provider,
            top_k_keyword=payload.top_k * 2,
            top_k_vector=payload.top_k * 2,
            material_id=payload.material_id,
            competency_code=payload.competency_code,
        )
        for c, score in hybrid_results:
            cid = str(getattr(c, "id", ""))
            if cid in seen_ids:
                continue
            seen_ids.add(cid)
            meta = getattr(c, "metadata", {}) or {}
            mat_id = getattr(c, "material_id", None)
            passages.append(
                RAGPassage(
                    chunk_id=cid,
                    material_id=mat_id,
                    material_title=get_material_title(mat_id),
                    page_number=meta.get("page_number") or meta.get("page"),
                    section=meta.get("section") or meta.get("heading") or f"Chunk #{meta.get('sequence', len(passages)+1)}",
                    text=getattr(c, "text", ""),
                    score=round(float(score), 4),
                    match_type="Hybrid RRF (Reciprocal Rank Fusion)",
                    token_count=meta.get("token_count", len(getattr(c, "text", "").split())),
                )
            )
            if len(passages) >= payload.top_k:
                break

    # Format LLM Context Preview
    context_blocks = []
    for idx, p in enumerate(passages[:payload.top_k], 1):
        page_info = f", Page {p.page_number}" if p.page_number else ""
        context_blocks.append(
            f"[Source {idx}: {p.material_title}{page_info} | Section: {p.section or 'General'}]\n{p.text}"
        )

    context_preview = (
        "=== RETRIEVED CURRICULUM CONTEXT SUPPLIED TO LLM ===\n\n"
        + ("\n\n".join(context_blocks) if context_blocks else "No passages retrieved matching query criteria.")
        + "\n\n=== GROUNDING INSTRUCTION ===\n"
        "You must answer the question using ONLY the verified facts above. If evidence is insufficient, state that clearly."
    )

    duration_ms = (time.perf_counter() - t0) * 1000

    return RAGExploreResponse(
        query=payload.query,
        passages=passages[:payload.top_k],
        total_evaluated=len(passages),
        retrieval_ms=round(duration_ms, 2),
        search_mode_used=payload.search_mode,
        llm_context_preview=context_preview,
    )
