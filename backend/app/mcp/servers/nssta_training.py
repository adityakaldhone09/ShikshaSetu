"""National Statistical Systems Training Academy (NSSTA) MCP Server implementation."""

from __future__ import annotations

import csv
import logging
import os
from typing import Any, Dict, List, Optional
from mcp.server.mcpserver import MCPServer

logger = logging.getLogger(__name__)


def _get_nssta_programmes() -> List[Dict[str, Any]]:
    csv_path = os.path.join(os.path.dirname(__file__), "../../../nssta_training_programmes.csv")
    results = []
    if os.path.exists(csv_path):
        try:
            with open(csv_path, mode="r", encoding="utf-8-sig") as f:
                reader = csv.DictReader(f)
                for row in reader:
                    results.append(row)
        except Exception as e:
            logger.warning("Failed to read NSSTA training CSV: %s", e)
    return results


def get_nssta_training_server() -> MCPServer:
    """Create and configure the NSSTA Training MCPServer."""
    server = MCPServer("nssta-training")

    @server.tool(
        description="Search NSSTA / TPAC training calendar by topic, programme name, venue, or institute (e.g. ISI Kolkata, DSE New Delhi, NSSTA Greater Noida)."
    )
    def search_training_programmes(
        topic: str,
        institute: Optional[str] = None,
        limit: int = 5,
    ) -> List[Dict[str, Any]]:
        """Search NSSTA programmes."""
        progs = _get_nssta_programmes()
        q_lower = topic.lower()
        matched = []

        for p in progs:
            p_name = p.get("programme_name", "").lower()
            p_topic = p.get("topic", "").lower()
            p_inst = p.get("institute", "").lower()

            if institute and institute.lower() not in p_inst:
                continue

            if q_lower in p_name or q_lower in p_topic or q_lower in p_inst:
                matched.append({
                    "programme_id": p.get("programme_id"),
                    "programme_name": p.get("programme_name"),
                    "category": p.get("training_category"),
                    "institute": p.get("institute"),
                    "duration": p.get("duration"),
                    "schedule": p.get("schedule"),
                    "target_participants": p.get("target_participants"),
                    "training_year": p.get("training_year"),
                })
                if len(matched) >= limit:
                    break

        return matched

    @server.tool(
        description="Retrieve nomination prerequisites, eligibility, target batch, and schedule details for a specific NSSTA training programme."
    )
    def get_programme_prerequisites(programme_id: str) -> Dict[str, Any]:
        """Get NSSTA programme prerequisites."""
        progs = _get_nssta_programmes()
        for p in progs:
            if p.get("programme_id") == programme_id:
                return {
                    "programme_id": p.get("programme_id"),
                    "programme_name": p.get("programme_name"),
                    "training_category": p.get("training_category"),
                    "institute": p.get("institute"),
                    "duration": p.get("duration"),
                    "batch_size": p.get("batch_size"),
                    "target_participants": p.get("target_participants"),
                    "training_mode": p.get("training_mode"),
                    "recommended_by_TPAC": p.get("recommended_by_TPAC"),
                    "source_document": p.get("source_document"),
                }
        return {"error": f"Programme {programme_id} not found in NSSTA calendar."}

    # Resources
    @server.resource("nssta://calendar/annual_schedule")
    def get_annual_schedule_resource() -> str:
        """NSSTA Advance Training Calendar Overview."""
        progs = _get_nssta_programmes()
        summary = [
            f"- {p.get('programme_id')}: {p.get('programme_name')} at {p.get('institute')} ({p.get('duration')})"
            for p in progs[:10]
        ]
        return "NSSTA Advance Training Calendar:\n" + "\n".join(summary)

    return server
