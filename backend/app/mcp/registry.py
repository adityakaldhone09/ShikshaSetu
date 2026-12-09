"""Central MCP Registry for server management, tool discovery, and execution."""

from __future__ import annotations

import asyncio
import logging
import time
import uuid
from datetime import datetime, UTC
from typing import Any, Dict, List, Optional
from pymongo.database import Database

from mcp.server.mcpserver import MCPServer
from .models import (
    MCPServerConfig,
    MCPServerType,
    MCPConnectionStatus,
    MCPTool,
    MCPResource,
    MCPPrompt,
    MCPPromptArgument,
    MCPToolExecutionResponse,
    MCPExecutionLog,
)
from .security import (
    check_tool_permission,
    is_sensitive_action,
    validate_input_schema,
    mask_sensitive_logs,
    MCPSecurityError,
)
from .servers.shikshasetu_core import get_shikshasetu_core_server
from .servers.igot_karmayogi import get_igot_karmayogi_server
from .servers.nssta_training import get_nssta_training_server

logger = logging.getLogger(__name__)

# Execution timeout in seconds
TOOL_TIMEOUT_SECONDS = 15.0


class MCPRegistry:
    """Singleton Registry managing MCP servers, discovery, permissions, and tool execution."""

    _instance: Optional[MCPRegistry] = None

    def __init__(self, database: Optional[Database] = None) -> None:
        self.db = database
        self._servers: Dict[str, MCPServerConfig] = {}
        self._server_instances: Dict[str, MCPServer] = {}
        self._tools_cache: Dict[str, List[MCPTool]] = {}
        self._resources_cache: Dict[str, List[MCPResource]] = {}
        self._prompts_cache: Dict[str, List[MCPPrompt]] = {}
        self._init_default_servers()

    @classmethod
    def get_instance(cls, database: Optional[Database] = None) -> MCPRegistry:
        if cls._instance is None:
            cls._instance = MCPRegistry(database)
        elif database is not None and cls._instance.db is None:
            cls._instance.db = database
        return cls._instance

    def _init_default_servers(self) -> None:
        """Initialize the 3 default government learning MCP servers."""
        defaults = [
            MCPServerConfig(
                server_id="shikshasetu-core",
                name="ShikshaSetu Core Platform",
                description="Official MoSPI Statistical Competency Framework, Curriculum RAG vectors, and capability analytics.",
                server_type=MCPServerType.IN_PROCESS,
                status=MCPConnectionStatus.DISCONNECTED,
                is_system=True,
                allowed_roles=["OFFICIAL", "TRAINER", "ADMIN"],
            ),
            MCPServerConfig(
                server_id="igot-karmayogi",
                name="iGOT Karmayogi National Hub",
                description="National civil service course repository with verified DoPT, ISTM, and LBSNAA courseware.",
                server_type=MCPServerType.IN_PROCESS,
                status=MCPConnectionStatus.DISCONNECTED,
                is_system=True,
                allowed_roles=["OFFICIAL", "TRAINER", "ADMIN"],
            ),
            MCPServerConfig(
                server_id="nssta-training",
                name="NSSTA National Academy Calendar",
                description="Advance Training Calendar, institutional prerequisites, and residential TPAC programmes.",
                server_type=MCPServerType.IN_PROCESS,
                status=MCPConnectionStatus.DISCONNECTED,
                is_system=True,
                allowed_roles=["OFFICIAL", "TRAINER", "ADMIN"],
            ),
        ]

        for s in defaults:
            self._servers[s.server_id] = s

        # Pre-instantiate MCPServer instances
        self._server_instances["shikshasetu-core"] = get_shikshasetu_core_server(self.db)
        self._server_instances["igot-karmayogi"] = get_igot_karmayogi_server()
        self._server_instances["nssta-training"] = get_nssta_training_server()

    async def list_servers(self) -> List[MCPServerConfig]:
        """Return all registered servers with their connection statuses."""
        return list(self._servers.values())

    async def get_server(self, server_id: str) -> Optional[MCPServerConfig]:
        return self._servers.get(server_id)

    async def connect_server(self, server_id: str) -> MCPServerConfig:
        """
        Connect to an MCP server and run discovery for tools, resources, and prompts.
        """
        server_config = self._servers.get(server_id)
        if not server_config:
            raise ValueError(f"MCP Server '{server_id}' not found.")

        server_config.status = MCPConnectionStatus.CONNECTING

        try:
            instance = self._server_instances.get(server_id)
            if not instance:
                if server_config.server_id == "shikshasetu-core":
                    instance = get_shikshasetu_core_server(self.db)
                elif server_config.server_id == "igot-karmayogi":
                    instance = get_igot_karmayogi_server()
                elif server_config.server_id == "nssta-training":
                    instance = get_nssta_training_server()
                else:
                    raise ValueError(f"Server instance not available for {server_id}")
                self._server_instances[server_id] = instance

            # 1. Discover tools
            raw_tools = await instance.list_tools()
            tools: List[MCPTool] = []
            for t in raw_tools:
                t_dict = t.model_dump()
                name = t_dict.get("name")
                desc = t_dict.get("description") or ""
                schema = t_dict.get("input_schema") or {}
                out_schema = t_dict.get("output_schema")

                # Determine role requirements and human approval necessity
                sensitive = is_sensitive_action(name)
                req_roles = ["ADMIN"] if sensitive else ["OFFICIAL", "TRAINER", "ADMIN"]

                tools.append(
                    MCPTool(
                        name=name,
                        title=t_dict.get("title") or name.replace("_", " ").title(),
                        description=desc,
                        input_schema=schema,
                        output_schema=out_schema,
                        server_id=server_id,
                        server_name=server_config.name,
                        requires_approval=sensitive,
                        approval_prompt=(
                            f"Confirm execution of sensitive action '{name}' on server '{server_config.name}'."
                            if sensitive else None
                        ),
                        allowed_roles=req_roles,
                    )
                )
            self._tools_cache[server_id] = tools

            # 2. Discover resources
            raw_resources = await instance.list_resources()
            resources: List[MCPResource] = []
            for r in raw_resources:
                r_dict = r.model_dump()
                resources.append(
                    MCPResource(
                        name=r_dict.get("name"),
                        uri=str(r_dict.get("uri")),
                        title=r_dict.get("title") or r_dict.get("name"),
                        description=r_dict.get("description"),
                        mime_type=r_dict.get("mime_type") or "text/plain",
                        server_id=server_id,
                        server_name=server_config.name,
                    )
                )
            self._resources_cache[server_id] = resources

            # 3. Discover prompts
            raw_prompts = await instance.list_prompts()
            prompts: List[MCPPrompt] = []
            for p in raw_prompts:
                p_dict = p.model_dump()
                raw_args = p_dict.get("arguments") or []
                args_list = [
                    MCPPromptArgument(
                        name=a.get("name"),
                        description=a.get("description"),
                        required=bool(a.get("required")),
                    )
                    for a in raw_args
                ]
                prompts.append(
                    MCPPrompt(
                        name=p_dict.get("name"),
                        title=p_dict.get("title") or p_dict.get("name"),
                        description=p_dict.get("description"),
                        arguments=args_list,
                        server_id=server_id,
                        server_name=server_config.name,
                    )
                )
            self._prompts_cache[server_id] = prompts

            # Update status
            server_config.status = MCPConnectionStatus.CONNECTED
            server_config.last_connected_at = datetime.now(UTC).isoformat()
            server_config.error_message = None
            server_config.tools_count = len(tools)
            server_config.resources_count = len(resources)
            server_config.prompts_count = len(prompts)

            logger.info(
                "MCP Server '%s' connected: %d tools, %d resources, %d prompts discovered",
                server_id, len(tools), len(resources), len(prompts),
            )
            return server_config

        except Exception as e:
            logger.exception("Failed to connect MCP server '%s': %s", server_id, e)
            server_config.status = MCPConnectionStatus.ERROR
            server_config.error_message = str(e)
            raise

    async def disconnect_server(self, server_id: str) -> MCPServerConfig:
        """Disconnect an MCP server."""
        server_config = self._servers.get(server_id)
        if not server_config:
            raise ValueError(f"MCP Server '{server_id}' not found.")

        server_config.status = MCPConnectionStatus.DISCONNECTED
        self._tools_cache.pop(server_id, None)
        self._resources_cache.pop(server_id, None)
        self._prompts_cache.pop(server_id, None)
        server_config.tools_count = 0
        server_config.resources_count = 0
        server_config.prompts_count = 0
        return server_config

    async def list_tools(
        self,
        server_id: Optional[str] = None,
        role: Optional[str] = None,
    ) -> List[MCPTool]:
        """List discovered tools optionally filtered by server and role."""
        tools: List[MCPTool] = []
        server_ids = [server_id] if server_id else list(self._servers.keys())

        for sid in server_ids:
            # If server not connected, attempt auto-connect for default system servers
            if sid not in self._tools_cache:
                try:
                    await self.connect_server(sid)
                except Exception:
                    continue

            for t in self._tools_cache.get(sid, []):
                if role and not check_tool_permission(role, t.allowed_roles):
                    continue
                tools.append(t)

        return tools

    async def list_resources(self, server_id: Optional[str] = None) -> List[MCPResource]:
        """List discovered resources."""
        res: List[MCPResource] = []
        server_ids = [server_id] if server_id else list(self._servers.keys())
        for sid in server_ids:
            if sid not in self._resources_cache:
                try:
                    await self.connect_server(sid)
                except Exception:
                    continue
            res.extend(self._resources_cache.get(sid, []))
        return res

    async def list_prompts(self, server_id: Optional[str] = None) -> List[MCPPrompt]:
        """List discovered prompts."""
        p_list: List[MCPPrompt] = []
        server_ids = [server_id] if server_id else list(self._servers.keys())
        for sid in server_ids:
            if sid not in self._prompts_cache:
                try:
                    await self.connect_server(sid)
                except Exception:
                    continue
            p_list.extend(self._prompts_cache.get(sid, []))
        return p_list

    async def execute_tool(
        self,
        server_id: str,
        tool_name: str,
        arguments: Dict[str, Any],
        user: Dict[str, Any],
        user_approved: bool = False,
    ) -> MCPToolExecutionResponse:
        """
        Execute an authorized MCP tool with validation, security gating, and audit logging.
        """
        t0 = time.perf_counter()
        execution_id = f"mcp-exec-{uuid.uuid4().hex[:12]}"
        user_id = str(user.get("_id") or user.get("id") or "anonymous")
        user_role = str(user.get("access_role") or user.get("role") or "OFFICIAL").strip().upper()

        server_config = self._servers.get(server_id)
        if not server_config:
            raise ValueError(f"MCP Server '{server_id}' not found.")

        # Ensure tools are loaded
        if server_id not in self._tools_cache:
            await self.connect_server(server_id)

        target_tool = next(
            (t for t in self._tools_cache.get(server_id, []) if t.name == tool_name),
            None,
        )
        if not target_tool:
            raise ValueError(f"Tool '{tool_name}' not discovered on server '{server_id}'.")

        # 1. Role-based permission check
        if not check_tool_permission(user_role, target_tool.allowed_roles):
            err_msg = f"Forbidden: role '{user_role}' is not authorized to invoke tool '{tool_name}'."
            self._log_execution(
                execution_id=execution_id,
                user_id=user_id,
                user_role=user_role,
                server_id=server_id,
                tool_name=tool_name,
                arguments=arguments,
                status="failed",
                error=err_msg,
                duration_ms=(time.perf_counter() - t0) * 1000,
            )
            raise MCPSecurityError(err_msg, code="ROLE_FORBIDDEN")

        # 2. Sensitive action human approval check
        if target_tool.requires_approval and not user_approved:
            duration_ms = (time.perf_counter() - t0) * 1000
            approval_msg = (
                target_tool.approval_prompt
                or f"Action '{tool_name}' makes persistent changes and requires explicit human confirmation."
            )
            return MCPToolExecutionResponse(
                execution_id=execution_id,
                tool_name=tool_name,
                server_id=server_id,
                status="requires_approval",
                requires_approval=True,
                approval_message=approval_msg,
                duration_ms=round(duration_ms, 2),
                timestamp=datetime.now(UTC).isoformat(),
            )

        # 3. Schema validation & argument sanitization
        validate_input_schema(arguments, target_tool.input_schema)

        # 4. Invoke tool via MCPServer with timeout
        instance = self._server_instances.get(server_id)
        if not instance:
            raise ValueError(f"Active MCPServer instance for '{server_id}' not initialized.")

        try:
            call_coro = instance.call_tool(tool_name, arguments)
            raw_res = await asyncio.wait_for(call_coro, timeout=TOOL_TIMEOUT_SECONDS)

            duration_ms = (time.perf_counter() - t0) * 1000

            # Parse MCP result
            parsed_result: Any = None
            if hasattr(raw_res, "structured_content") and raw_res.structured_content:
                parsed_result = raw_res.structured_content
            elif hasattr(raw_res, "content") and raw_res.content:
                texts = [getattr(c, "text", "") for c in raw_res.content if hasattr(c, "text")]
                parsed_result = "\n".join(texts)
            else:
                parsed_result = str(raw_res)

            # Check if inner result indicates an error
            is_err = getattr(raw_res, "is_error", False)
            status_str = "failed" if is_err else "completed"

            # 5. Safe audit logging
            self._log_execution(
                execution_id=execution_id,
                user_id=user_id,
                user_role=user_role,
                server_id=server_id,
                tool_name=tool_name,
                arguments=arguments,
                status=status_str,
                result=parsed_result,
                duration_ms=duration_ms,
            )

            return MCPToolExecutionResponse(
                execution_id=execution_id,
                tool_name=tool_name,
                server_id=server_id,
                status=status_str,
                result=parsed_result,
                duration_ms=round(duration_ms, 2),
                timestamp=datetime.now(UTC).isoformat(),
            )

        except asyncio.TimeoutError:
            duration_ms = (time.perf_counter() - t0) * 1000
            err_msg = f"Tool '{tool_name}' timed out after {TOOL_TIMEOUT_SECONDS}s"
            self._log_execution(
                execution_id=execution_id,
                user_id=user_id,
                user_role=user_role,
                server_id=server_id,
                tool_name=tool_name,
                arguments=arguments,
                status="failed",
                error=err_msg,
                duration_ms=duration_ms,
            )
            return MCPToolExecutionResponse(
                execution_id=execution_id,
                tool_name=tool_name,
                server_id=server_id,
                status="failed",
                error=err_msg,
                duration_ms=round(duration_ms, 2),
                timestamp=datetime.now(UTC).isoformat(),
            )
        except Exception as e:
            duration_ms = (time.perf_counter() - t0) * 1000
            err_msg = str(e)
            self._log_execution(
                execution_id=execution_id,
                user_id=user_id,
                user_role=user_role,
                server_id=server_id,
                tool_name=tool_name,
                arguments=arguments,
                status="failed",
                error=err_msg,
                duration_ms=duration_ms,
            )
            return MCPToolExecutionResponse(
                execution_id=execution_id,
                tool_name=tool_name,
                server_id=server_id,
                status="failed",
                error=err_msg,
                duration_ms=round(duration_ms, 2),
                timestamp=datetime.now(UTC).isoformat(),
            )

    def _log_execution(
        self,
        execution_id: str,
        user_id: str,
        user_role: str,
        server_id: str,
        tool_name: str,
        arguments: Dict[str, Any],
        status: str,
        result: Any = None,
        error: Optional[str] = None,
        duration_ms: float = 0.0,
    ) -> None:
        """Persist execution log into MongoDB collection mcp_execution_logs."""
        if self.db is None:
            return

        try:
            preview = None
            if result is not None:
                preview = str(result)[:300]

            log_doc = {
                "_id": execution_id,
                "user_id": user_id,
                "user_role": user_role,
                "server_id": server_id,
                "tool_name": tool_name,
                "arguments": mask_sensitive_logs(arguments),
                "status": status,
                "result_preview": preview,
                "error": error,
                "duration_ms": round(duration_ms, 2),
                "created_at": datetime.now(UTC).isoformat(),
            }
            self.db["mcp_execution_logs"].insert_one(log_doc)
        except Exception as e:
            logger.warning("Failed to save MCP execution log: %s", e)

    async def get_execution_logs(self, limit: int = 50, user_id: Optional[str] = None) -> List[MCPExecutionLog]:
        """Retrieve recent tool execution audit logs."""
        if self.db is None:
            return []

        try:
            query = {}
            if user_id:
                query["user_id"] = user_id
            cursor = self.db["mcp_execution_logs"].find(query).sort("created_at", -1).limit(limit)
            logs = []
            for doc in cursor:
                logs.append(
                    MCPExecutionLog(
                        id=str(doc.get("_id")),
                        user_id=str(doc.get("user_id")),
                        user_role=str(doc.get("user_role")),
                        tool_name=str(doc.get("tool_name")),
                        server_id=str(doc.get("server_id")),
                        arguments=doc.get("arguments", {}),
                        status=str(doc.get("status")),
                        result_preview=doc.get("result_preview"),
                        error=doc.get("error"),
                        duration_ms=float(doc.get("duration_ms", 0.0)),
                        created_at=str(doc.get("created_at")),
                    )
                )
            return logs
        except Exception as e:
            logger.warning("Failed to retrieve MCP execution logs: %s", e)
            return []

    async def register_server(self, server_config: MCPServerConfig) -> MCPServerConfig:
        """Register a new external MCP server (Admin only)."""
        if server_config.server_id in self._servers:
            raise ValueError(f"Server with ID '{server_config.server_id}' already registered.")
        self._servers[server_config.server_id] = server_config
        return server_config


def get_mcp_registry(database: Optional[Database] = None) -> MCPRegistry:
    return MCPRegistry.get_instance(database)
