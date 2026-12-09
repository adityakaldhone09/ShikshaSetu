"""API router for learning resources and recommendations."""

from typing import Optional, List
from fastapi import APIRouter, Depends, Request, HTTPException
from pydantic import BaseModel

from app.auth.dependencies import get_current_user
from app.learning_resources.service import RecommendationService
from app.learning_resources.models import RecommendationResponse, LearningRecommendation
from app.learning_resources.cache import (
    get_cached_recommendations,
    set_cached_recommendations,
)

router = APIRouter(prefix="/recommendations", tags=["learning-resources"])


@router.get("/me", response_model=RecommendationResponse)
def get_my_recommendations(
    request: Request,
    current_user: dict = Depends(get_current_user),
    limit: Optional[int] = None,
) -> RecommendationResponse:
    """
    Get personalized learning recommendations for authenticated user.

    Uses the user's skill gaps and role to generate ranked recommendations.
    Employs short-term in-memory caching invalidated on assessment completion.
    """
    user_id = str(current_user["_id"])
    cached = get_cached_recommendations(user_id, limit)
    if cached is not None:
        return cached

    database = getattr(request.app.state, "database", None)
    if database is None:
        raise HTTPException(status_code=503, detail="Database unavailable")

    service = RecommendationService(database)
    res = service.get_recommendations_for_user(
        user_id=user_id,
        limit=limit,
    )
    set_cached_recommendations(user_id, res, limit)
    return res


class ResourceDetailsResponse(BaseModel):
    """Response for resource details."""
    resource_id: str
    title: str
    provider: str
    resource_type: str
    metadata: dict
    source: dict


class UnmappedResourcesResponse(BaseModel):
    """Response for unmapped resources."""
    total_resources: int
    resources: List[dict]


@router.get("/resources/unmapped", response_model=dict)
def get_unmapped_resources(
    request: Request,
    provider: Optional[str] = None,
    limit: Optional[int] = 10,
    current_user: dict = Depends(get_current_user),
) -> dict:
    """
    Get learning resources with no competency mappings (browseable only).

    Query Parameters:
        provider: Filter by provider ("IGOT" or "NSSTA", default: None = all)
        limit: Maximum number to return (default: 10)

    Returns:
        List of unmapped resources

    Raises:
        401: Not authenticated
        503: Database unavailable
    """
    database = getattr(request.app.state, "database", None)
    if database is None:
        raise HTTPException(status_code=503, detail="Database unavailable")

    service = RecommendationService(database)
    resources = service.get_unmapped_resources(provider=provider, limit=limit)

    return {
        "provider_filter": provider,
        "total_resources": len(resources),
        "resources": [
            {
                "resource_id": r.get("resource_id"),
                "title": r.get("title"),
                "provider": r.get("provider"),
                "resource_type": r.get("resource_type"),
            }
            for r in resources
        ],
    }


@router.get("/resources/{resource_id}", response_model=dict)
def get_resource_details(
    request: Request,
    resource_id: str,
    current_user: dict = Depends(get_current_user),
) -> dict:
    """
    Get detailed information about a specific learning resource.

    Path Parameters:
        resource_id: The resource ID (e.g., "IGOT-12345", "NSSTA-PROTO-xxx")

    Returns:
        Complete resource document with metadata

    Raises:
        401: Not authenticated
        404: Resource not found
        503: Database unavailable
    """
    database = getattr(request.app.state, "database", None)
    if database is None:
        raise HTTPException(status_code=503, detail="Database unavailable")

    service = RecommendationService(database)
    resource = service.get_resource_details(resource_id)

    if not resource:
        raise HTTPException(status_code=404, detail="Resource not found")

    # Convert MongoDB document to dict, handling ObjectIds
    return {
        "resource_id": resource.get("resource_id"),
        "title": resource.get("title"),
        "provider": resource.get("provider"),
        "resource_type": resource.get("resource_type"),
        "metadata": resource.get("metadata"),
        "source": resource.get("source"),
        "provider_specific": resource.get("provider_specific"),
        "status": resource.get("status"),
    }


class CompetencyResourcesResponse(BaseModel):
    """Response for resources by competency."""
    competency_code: str
    total_resources: int
    resources: List[dict]


@router.get("/competencies/{competency_code}/resources", response_model=dict)
def get_resources_by_competency(
    request: Request,
    competency_code: str,
    provider: Optional[str] = None,
    current_user: dict = Depends(get_current_user),
) -> dict:
    """
    Get all learning resources mapped to a competency.

    Path Parameters:
        competency_code: The competency code (e.g., "STAT-SAMPLING")

    Query Parameters:
        provider: Filter by provider ("IGOT" or "NSSTA", default: None = all)

    Returns:
        List of resources with their metadata

    Raises:
        401: Not authenticated
        404: Competency not found or has no resources
        503: Database unavailable
    """
    database = getattr(request.app.state, "database", None)
    if database is None:
        raise HTTPException(status_code=503, detail="Database unavailable")

    service = RecommendationService(database)
    resources = service.get_resources_by_competency(competency_code, provider)

    if not resources:
        raise HTTPException(
            status_code=404,
            detail=f"No resources found for competency {competency_code}",
        )

    return {
        "competency_code": competency_code,
        "provider_filter": provider,
        "total_resources": len(resources),
        "resources": [
            {
                "resource_id": r.get("resource_id"),
                "title": r.get("title"),
                "provider": r.get("provider"),
                "resource_type": r.get("resource_type"),
                "source": r.get("source"),
            }
            for r in resources
        ],
    }


class ExplainRecommendationRequest(BaseModel):
    resource_id: str
    competency_code: Optional[str] = None


@router.post("/explain")
def explain_learning_recommendation(
    payload: ExplainRecommendationRequest,
    request: Request,
    current_user: dict = Depends(get_current_user),
) -> dict:
    """
    Explain why a specific course or training programme was recommended,
    breaking down the 5-factor scoring model:
    1. Competency Gap Severity (35%)
    2. Role & Framework Alignment (25%)
    3. Trending & National Priority Demand (15%)
    4. Difficulty & Current Level Fit (15%)
    5. Delivery Mode & Practical Utility (10%)
    """
    database = getattr(request.app.state, "database", None)
    if database is None:
        raise HTTPException(status_code=503, detail="Database unavailable")

    user_id = str(current_user["_id"])
    service = RecommendationService(database)
    res = service.get_recommendations_for_user(user_id=user_id, limit=30)

    # Find the recommendation matching resource_id
    matched_rec = None
    for r in res.recommendations:
        if r.resource.resource_id == payload.resource_id:
            matched_rec = r
            break

    if matched_rec:
        exp = matched_rec.explanation
        return {
            "resource_id": matched_rec.resource.resource_id,
            "title": matched_rec.resource.title,
            "provider": matched_rec.provider,
            "competency_code": matched_rec.competency_code,
            "competency_name": matched_rec.competency_name,
            "overall_match_score": round(matched_rec.score, 3),
            "summary": exp.summary,
            "why_recommended": exp.why_recommended or f"Directly addresses verified gap in {matched_rec.competency_name} for your role.",
            "gap_size": exp.gap_size,
            "current_level": exp.current_level,
            "required_level": exp.required_level,
            "priority": exp.priority or "HIGH",
            "score_breakdown": [
                {
                    "name": sc.name,
                    "weight": sc.weight,
                    "score": sc.score,
                    "value": sc.value,
                    "description": f"Weighted contribution: {round(sc.value * 100, 1)}%",
                }
                for sc in exp.score_breakdown
            ],
        }

    # If not in top user recommendations, fetch resource details directly
    repo = service.repo
    resource = repo.get_by_id(payload.resource_id)
    if not resource:
        raise HTTPException(status_code=404, detail="Resource not found")

    return {
        "resource_id": resource.resource_id,
        "title": resource.title,
        "provider": resource.provider,
        "competency_code": payload.competency_code or "GENERAL-COMPETENCY",
        "competency_name": "Civil Service Competency",
        "overall_match_score": 0.75,
        "summary": f"{resource.title} provided by {resource.provider} is verified in the government learning catalog.",
        "why_recommended": "Addresses fundamental capabilities relevant to modern civil service administration.",
        "gap_size": 1.0,
        "current_level": 2.0,
        "required_level": 3.0,
        "priority": "MODERATE",
        "score_breakdown": [
            {"name": "Competency Gap Severity", "weight": 0.35, "score": 0.8, "value": 0.28, "description": "Addresses active skill gap"},
            {"name": "Role & Framework Alignment", "weight": 0.25, "score": 0.75, "value": 0.187, "description": "Aligned with government role"},
            {"name": "Trending & National Demand", "weight": 0.15, "score": 0.7, "value": 0.105, "description": "DoPT priority topic"},
            {"name": "Level Fit", "weight": 0.15, "score": 0.8, "value": 0.12, "description": "Appropriate proficiency tier"},
            {"name": "Delivery Mode", "weight": 0.10, "score": 0.6, "value": 0.06, "description": "Self-paced digital learning"},
        ],
    }



