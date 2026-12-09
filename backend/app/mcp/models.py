"""Pydantic models and schemas for MCP Integration."""

from enum import Enum
from typing import Any, Dict, List, Optional
from datetime import datetime
from pydantic import BaseModel, Field


class MCPServerType(str, Enum):
    IN_PROCESS = "in_process"
    STDIO = "stdio"
    SSE = "sse"


class MCPConnectionStatus(str, Enum):
    CONNECTED = "connected"
    DISCONNECTED = "disconnected"
    ERROR = "error"
    CONNECTING = "connecting"


class MCPServerConfig(BaseModel):
    server_id: str
    name: str
    description: str
    server_type: MCPServerType = MCPServerType.IN_PROCESS
    command: Optional[str] = None
    args: List[str] = Field(default_factory=list)
    url: Optional[str] = None
    env: Dict[str, str] = Field(default_factory=dict)
    status: MCPConnectionStatus = MCPConnectionStatus.DISCONNECTED
    last_connected_at: Optional[str] = None
    error_message: Optional[str] = None
    capabilities: Dict[str, bool] = Field(
        default_factory=lambda: {"tools": True, "resources": True, "prompts": True}
    )
    allowed_roles: List[str] = Field(
        default_factory=lambda: ["OFFICIAL", "TRAINER", "ADMIN"]
    )
    is_system: bool = False
    tools_count: int = 0
    resources_count: int = 0
    prompts_count: int = 0


class MCPTool(BaseModel):
    name: str
    title: Optional[str] = None
    description: str
    input_schema: Dict[str, Any] = Field(default_factory=dict)
    output_schema: Optional[Dict[str, Any]] = None
    server_id: str
    server_name: str
    requires_approval: bool = False
    approval_prompt: Optional[str] = None
    allowed_roles: List[str] = Field(
        default_factory=lambda: ["OFFICIAL", "TRAINER", "ADMIN"]
    )


class MCPResource(BaseModel):
    name: str
    uri: str
    title: Optional[str] = None
    description: Optional[str] = None
    mime_type: Optional[str] = "text/plain"
    server_id: str
    server_name: str


class MCPPromptArgument(BaseModel):
    name: str
    description: Optional[str] = None
    required: bool = False


class MCPPrompt(BaseModel):
    name: str
    title: Optional[str] = None
    description: Optional[str] = None
    arguments: List[MCPPromptArgument] = Field(default_factory=list)
    server_id: str
    server_name: str


class MCPToolExecutionRequest(BaseModel):
    arguments: Dict[str, Any] = Field(default_factory=dict)
    user_approved: bool = False


class MCPToolExecutionResponse(BaseModel):
    execution_id: str
    tool_name: str
    server_id: str
    status: str  # "completed", "failed", "requires_approval"
    result: Any = None
    error: Optional[str] = None
    duration_ms: float = 0.0
    timestamp: str
    requires_approval: bool = False
    approval_message: Optional[str] = None


class MCPExecutionLog(BaseModel):
    id: str
    user_id: str
    user_role: str
    tool_name: str
    server_id: str
    arguments: Dict[str, Any] = Field(default_factory=dict)
    status: str
    result_preview: Optional[str] = None
    error: Optional[str] = None
    duration_ms: float
    created_at: str


class RegisterServerRequest(BaseModel):
    server_id: str
    name: str
    description: str
    server_type: MCPServerType = MCPServerType.IN_PROCESS
    command: Optional[str] = None
    args: List[str] = Field(default_factory=list)
    url: Optional[str] = None
    env: Dict[str, str] = Field(default_factory=dict)
    allowed_roles: List[str] = Field(
        default_factory=lambda: ["OFFICIAL", "TRAINER", "ADMIN"]
    )
