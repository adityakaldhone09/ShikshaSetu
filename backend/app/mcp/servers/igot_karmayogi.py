"""iGOT Karmayogi National Learning Hub MCP Server implementation."""

from __future__ import annotations

import csv
import logging
import os
from typing import Any, Dict, List, Optional
from mcp.server.mcpserver import MCPServer

logger = logging.getLogger(__name__)


def _get_igot_courses() -> List[Dict[str, Any]]:
    csv_path = os.path.join(os.path.dirname(__file__), "../../../igot_courses_enriched.csv")
    results = []
    if os.path.exists(csv_path):
        try:
            with open(csv_path, mode="r", encoding="utf-8-sig") as f:
                reader = csv.DictReader(f)
                for row in reader:
                    results.append(row)
        except Exception as e:
            logger.warning("Failed to read iGOT courses CSV: %s", e)
    return results


def get_igot_karmayogi_server() -> MCPServer:
    """Create and configure the iGOT Karmayogi MCPServer."""
    server = MCPServer("igot-karmayogi")

    @server.tool(
        description="Search civil service courses on iGOT Karmayogi portal by keyword, competency code, or provider (e.g. DoPT, ISTM, Kyndryl, IIT)."
    )
    def search_igot_courses(
        query: str,
        provider: Optional[str] = None,
        competency_code: Optional[str] = None,
        limit: int = 5,
    ) -> List[Dict[str, Any]]:
        """Search iGOT courses."""
        courses = _get_igot_courses()
        q_lower = query.lower()
        matched = []

        for c in courses:
            title = c.get("course_title", "").lower()
            p = c.get("provider", "").lower()
            tags = c.get("tags", "").lower()
            comps = c.get("derived_competencies", "").lower()

            if provider and provider.lower() not in p:
                continue
            if competency_code and competency_code.lower() not in comps:
                continue

            if q_lower in title or q_lower in p or q_lower in tags or q_lower in comps:
                matched.append({
                    "course_id": c.get("course_id"),
                    "course_title": c.get("course_title"),
                    "provider": c.get("provider"),
                    "duration": c.get("duration"),
                    "difficulty_level": c.get("difficulty_level"),
                    "course_url": c.get("course_url"),
                    "competencies": c.get("derived_competencies"),
                })
                if len(matched) >= limit:
                    break

        return matched

    @server.tool(
        description="Retrieve comprehensive details and enrollment requirements for a specific iGOT course ID."
    )
    def get_course_details(course_id: str) -> Dict[str, Any]:
        """Get iGOT course details."""
        courses = _get_igot_courses()
        for c in courses:
            if c.get("course_id") == course_id:
                return {
                    "course_id": c.get("course_id"),
                    "course_title": c.get("course_title"),
                    "provider": c.get("provider"),
                    "author_creator": c.get("author_creator"),
                    "duration": c.get("duration"),
                    "difficulty_level": c.get("difficulty_level"),
                    "course_type": c.get("course_type"),
                    "course_url": c.get("course_url"),
                    "derived_domain": c.get("derived_domain"),
                    "derived_competencies": c.get("derived_competencies"),
                    "target_role": c.get("derived_target_roles") or c.get("target_role"),
                }
        return {"error": f"Course ID {course_id} not found in iGOT catalog."}

    @server.tool(
        description="Retrieve curated recommended training pathways and course sequences for civil service roles (e.g., 'Statistical Officer', 'Survey Statistician')."
    )
    def get_curated_pathways(role_name: str) -> List[Dict[str, Any]]:
        """Get curated pathways for role."""
        courses = _get_igot_courses()
        matched = []
        r_lower = role_name.lower()
        for c in courses:
            target = (c.get("target_role") or c.get("derived_target_roles") or "").lower()
            title = c.get("course_title", "").lower()
            if r_lower in target or "governance" in title or "data" in title or "ai" in title:
                matched.append({
                    "course_title": c.get("course_title"),
                    "provider": c.get("provider"),
                    "duration": c.get("duration"),
                    "course_url": c.get("course_url"),
                })
                if len(matched) >= 4:
                    break
        return matched

    # Resources
    @server.resource("igot://catalog/providers")
    def get_providers_resource() -> str:
        """Verified government training academies and partner institutions."""
        return (
            "Verified iGOT Karmayogi Course Providers:\n"
            "- ISTM (Institute of Secretariat Training and Management)\n"
            "- LBSNAA (Lal Bahadur Shastri National Academy of Administration)\n"
            "- MoSPI (Ministry of Statistics and Programme Implementation)\n"
            "- NSSTA (National Statistical Systems Training Academy)\n"
            "- Kyndryl & Data Security Council of India\n"
            "- Indian Institute of Science (IISc) Bengaluru\n"
            "- IIT Hyderabad"
        )

    @server.resource("igot://courses/code_of_conduct")
    def get_code_of_conduct_resource() -> str:
        """Civil Services Code of Conduct and Public Governance Values."""
        return (
            "Civil Services Mandatory Learning Module:\n"
            "Title: Code of Conduct and Ethics in Public Service\n"
            "Provider: DoPT & ISTM\n"
            "Duration: 1h 30m\n"
            "Key Focus: Transparency, Accountability, Constitutional Integrity, Citizen-Centric Governance."
        )

    # Prompts
    @server.prompt("recommend_training_pathway")
    def recommend_training_pathway_prompt(officer_role: str, focus_area: str) -> str:
        """Prompt template for recommending training pathways."""
        return (
            f"Recommend a sequential 3-course iGOT Karmayogi learning pathway for an officer serving as '{officer_role}' "
            f"seeking to build advanced mastery in '{focus_area}'. Include time investment and expected capability outcome."
        )

    return server
