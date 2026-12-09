"""Model Context Protocol (MCP) integration package for ShikshaSetu."""

from .models import (
    MCPServerConfig,
    MCPServerType,
    MCPConnectionStatus,
    MCPTool,
    MCPResource,
    MCPPrompt,
    MCPToolExecutionRequest,
    MCPToolExecutionResponse,
    MCPExecutionLog,
)
from .registry import MCPRegistry, get_mcp_registry

__all__ = [
    "MCPServerConfig",
    "MCPServerType",
    "MCPConnectionStatus",
    "MCPTool",
    "MCPResource",
    "MCPPrompt",
    "MCPToolExecutionRequest",
    "MCPToolExecutionResponse",
    "MCPExecutionLog",
    "MCPRegistry",
    "get_mcp_registry",
]
