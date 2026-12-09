"""FastAPI router for Model Context Protocol (MCP) integrations."""

from __future__ import annotations

import logging
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Request, status

from app.auth.dependencies import get_current_user, require_admin
from app.mcp.models import (
    MCPServerConfig,
    MCPTool,
    MCPResource,
    MCPPrompt,
    MCPToolExecutionRequest,
    MCPToolExecutionResponse,
    MCPExecutionLog,
    RegisterServerRequest,
)
from app.mcp.registry import get_mcp_registry
from app.mcp.security import MCPSecurityError

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/mcp", tags=["mcp"])


def _get_registry(request: Request):
    database = getattr(request.app.state, "database", None)
    return get_mcp_registry(database)


@router.get("/servers", response_model=List[MCPServerConfig])
async def list_mcp_servers(
    request: Request,
    current_user: dict = Depends(get_current_user),
) -> List[MCPServerConfig]:
    """List all configured MCP servers and their connection statuses."""
    registry = _get_registry(request)
    return await registry.list_servers()


@router.post("/servers/{server_id}/connect", response_model=MCPServerConfig)
async def connect_mcp_server(
    server_id: str,
    request: Request,
    current_user: dict = Depends(get_current_user),
) -> MCPServerConfig:
    """Connect to a configured MCP server and discover its capabilities."""
    registry = _get_registry(request)
    try:
        return await registry.connect_server(server_id)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to connect MCP server: {e}")


@router.post("/servers/{server_id}/disconnect", response_model=MCPServerConfig)
async def disconnect_mcp_server(
    server_id: str,
    request: Request,
    current_user: dict = Depends(get_current_user),
) -> MCPServerConfig:
    """Disconnect an MCP server."""
    registry = _get_registry(request)
    try:
        return await registry.disconnect_server(server_id)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))


@router.get("/tools", response_model=List[MCPTool])
async def list_all_tools(
    request: Request,
    server_id: Optional[str] = Query(default=None),
    current_user: dict = Depends(get_current_user),
) -> List[MCPTool]:
    """List discovered MCP tools accessible to the caller's role."""
    registry = _get_registry(request)
    user_role = str(current_user.get("access_role") or current_user.get("role") or "OFFICIAL")
    return await registry.list_tools(server_id=server_id, role=user_role)


@router.get("/servers/{server_id}/tools", response_model=List[MCPTool])
async def list_server_tools(
    server_id: str,
    request: Request,
    current_user: dict = Depends(get_current_user),
) -> List[MCPTool]:
    """List tools discovered on a specific server."""
    registry = _get_registry(request)
    user_role = str(current_user.get("access_role") or current_user.get("role") or "OFFICIAL")
    return await registry.list_tools(server_id=server_id, role=user_role)


@router.get("/servers/{server_id}/resources", response_model=List[MCPResource])
async def list_server_resources(
    server_id: str,
    request: Request,
    current_user: dict = Depends(get_current_user),
) -> List[MCPResource]:
    """List resources exposed by a specific MCP server."""
    registry = _get_registry(request)
    return await registry.list_resources(server_id=server_id)


@router.get("/servers/{server_id}/prompts", response_model=List[MCPPrompt])
async def list_server_prompts(
    server_id: str,
    request: Request,
    current_user: dict = Depends(get_current_user),
) -> List[MCPPrompt]:
    """List prompts exposed by a specific MCP server."""
    registry = _get_registry(request)
    return await registry.list_prompts(server_id=server_id)


@router.post("/servers/{server_id}/tools/{tool_name}/execute", response_model=MCPToolExecutionResponse)
async def execute_mcp_tool(
    server_id: str,
    tool_name: str,
    payload: MCPToolExecutionRequest,
    request: Request,
    current_user: dict = Depends(get_current_user),
) -> MCPToolExecutionResponse:
    """
    Execute an authorized MCP tool with parameter schema validation,
    sensitive operation gating, and audit logging.
    """
    registry = _get_registry(request)
    try:
        return await registry.execute_tool(
            server_id=server_id,
            tool_name=tool_name,
            arguments=payload.arguments,
            user=current_user,
            user_approved=payload.user_approved,
        )
    except MCPSecurityError as e:
        status_code = status.HTTP_403_FORBIDDEN if e.code == "ROLE_FORBIDDEN" else status.HTTP_400_BAD_REQUEST
        raise HTTPException(status_code=status_code, detail=e.message)
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(e))
    except Exception as e:
        logger.exception("MCP tool execution failed: %s", e)
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=f"Tool execution failed: {e}")


@router.get("/logs", response_model=List[MCPExecutionLog])
async def get_execution_logs(
    request: Request,
    limit: int = Query(default=50, le=100),
    current_user: dict = Depends(get_current_user),
) -> List[MCPExecutionLog]:
    """Retrieve tool execution audit history."""
    registry = _get_registry(request)
    user_role = str(current_user.get("access_role") or current_user.get("role") or "").strip().upper()
    user_id = str(current_user["_id"]) if user_role != "ADMIN" else None
    return await registry.get_execution_logs(limit=limit, user_id=user_id)


@router.post("/servers", response_model=MCPServerConfig)
async def register_mcp_server(
    payload: RegisterServerRequest,
    request: Request,
    current_user: dict = Depends(require_admin),
) -> MCPServerConfig:
    """Register a new external MCP server (Administrator only)."""
    registry = _get_registry(request)
    server_config = MCPServerConfig(
        server_id=payload.server_id,
        name=payload.name,
        description=payload.description,
        server_type=payload.server_type,
        command=payload.command,
        args=payload.args,
        url=payload.url,
        env=payload.env,
        allowed_roles=payload.allowed_roles,
        is_system=False,
    )
    try:
        return await registry.register_server(server_config)
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))
