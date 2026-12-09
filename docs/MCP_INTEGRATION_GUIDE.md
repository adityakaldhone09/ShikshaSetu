# ShikshaSetu Model Context Protocol (MCP) Integration Guide

This guide explains how ShikshaSetu integrates with the Model Context Protocol (MCP v2.3+), how to discover and invoke tools, how the security and permission model operates, and how to add custom MCP servers (In-Process, stdio, SSE).

---

## 1. Architectural Overview

ShikshaSetu strictly decouples **Internal Tools** from **External MCP Tools**:

```
┌─────────────────────────────────────────────────────────────┐
│                    ShikshaSetu Frontend                     │
│  - AI Tools Workspace (/trainer/ai-tools, /official/...)    │
│  - MCP Integration Centre (Server Cards, Schema Explorer)   │
└──────────────────────────────┬──────────────────────────────┘
                               │ HTTPS / REST API
                               ▼
┌─────────────────────────────────────────────────────────────┐
│                    ShikshaSetu API Layer                    │
│  - /api/v1/mcp/* (Servers, Tools, Resources, Execution)     │
│  - /api/v1/rag/* (Curriculum RAG Explorer)                  │
│  - /api/v1/learning-materials/* (Document Intelligence)     │
└──────────────────────────────┬──────────────────────────────┘
                               │
                               ▼
┌─────────────────────────────────────────────────────────────┐
│                 MCP Registry & Security Gateway             │
│  - Role-Based Access Control (Learner, Trainer, Admin)       │
│  - JSONSchema Argument Validation                           │
│  - Dangerous Pattern Sanitizer (Path traversal, code inj.)  │
│  - Two-Man Approval Gate for Sensitive Actions              │
│  - Audit Logging to MongoDB `mcp_execution_logs`            │
└───────────────┬─────────────────────────────┬───────────────┘
                │                             │
    In-Process FastMCP Servers          stdio / SSE Servers
    ┌───────────┴───────────┐         ┌───────────────┴───────────────┐
    │ shikshasetu-core      │         │ External Educational Adapters │
    │ igot-karmayogi        │         │ Custom Department Systems     │
    │ nssta-training        │         └───────────────────────────────┘
    └───────────────────────┘
```

---

## 2. Configured Out-of-the-Box MCP Servers

| Server ID | Transport | Tools Exposed | Sensitive Operations | Primary Use Case |
|---|---|---|---|---|
| `shikshasetu-core` | `in-process` | `search_competency_framework`, `get_competency_details`, `calculate_skill_gap`, `query_curriculum_rag`, `reindex_curriculum` | `reindex_curriculum` (requires explicit admin approval) | Core civil service competency taxonomy and curriculum RAG |
| `igot-karmayogi` | `in-process` | `search_igot_courses`, `get_course_details`, `get_curated_pathways` | None | Integration with the National Programme for Civil Services Capacity Building |
| `nssta-training` | `in-process` | `search_training_programmes`, `get_programme_prerequisites` | None | National Statistical Systems Training Academy calendar and prerequisites |

---

## 3. Security and Permission Model

### 3.1 Role-Based Access Control (RBAC)
Every tool discovery and execution request validates the user's role against permissions defined in `backend/app/mcp/security.py`:

- **Official (Learner):** Can access read-only learning tools (`search_competency_framework`, `query_curriculum_rag`, `search_igot_courses`, `search_training_programmes`).
- **Trainer:** Can access all learner tools plus document intelligence, question generation, and assessment tools.
- **Admin:** Unrestricted access to all tools, server configuration, and administrative reindexing.

### 3.2 Human Approval Gate for Sensitive Actions
Any tool with names matching sensitive patterns (e.g., `reindex_`, `delete_`, `purge_`, `reset_`, `grant_`) triggers an approval gate:
- First execution attempt returns status `"requires_approval"`.
- A confirmation prompt is shown in the UI detailing the action and risk.
- Only when submitted with `user_approved: true` by an authorized Administrator will the action proceed.

### 3.3 Argument Validation & Sanitization
- Every tool payload is checked against the tool's JSON Schema before invocation.
- All string parameters are scanned for path traversal (`../`, `..\`) and shell injection metacharacters (`;`, `&&`, `|`, `` ` ``, `$`).

---

## 4. How to Add a New MCP Server

### 4.1 Adding an In-Process Server (Python)
1. Create a server file in `backend/app/mcp/servers/my_server.py`:

```python
from mcp.server.mcpserver import MCPServer

my_server = MCPServer("my-custom-server")

@my_server.tool()
def lookup_department_circular(circular_id: str) -> dict:
    """Lookup an official civil service administrative circular by ID."""
    # Implement lookup against real database or API
    return {"id": circular_id, "title": "Civil Service Regulations 2026"}
```

2. Register the server in `backend/app/mcp/registry.py`:
```python
from app.mcp.servers.my_server import my_server

self.register_in_process_server(
    server_id="my-custom-server",
    name="Custom Department Circulars",
    description="Provides access to department notifications and circulars.",
    server_instance=my_server,
    supported_roles=["TRAINER", "ADMIN"]
)
```

### 4.2 Adding a Stdio or SSE External Server
Administrators can register external MCP servers dynamically via the UI or `POST /api/v1/mcp/servers`:

```json
{
  "id": "external-stats-server",
  "name": "MoSPI Statistics Hub",
  "description": "Exposes National Indicator Framework (NIF) metrics via stdio",
  "transport_type": "stdio",
  "command": "python",
  "args": ["-m", "mospi_mcp_server"],
  "env": {
    "MOSPI_API_KEY": "${SECURE_VAULT_KEY}"
  },
  "supported_roles": ["TRAINER", "ADMIN"]
}
```

---

## 5. API Reference

- `GET /api/v1/mcp/servers`: List all configured MCP servers and their real-time connection status.
- `POST /api/v1/mcp/servers/{server_id}/connect`: Connect and trigger tool/resource discovery.
- `POST /api/v1/mcp/servers/{server_id}/disconnect`: Disconnect server.
- `GET /api/v1/mcp/tools`: List all discovered tools filtered by user role.
- `GET /api/v1/mcp/servers/{server_id}/resources`: List exposed resources (e.g. taxonomy schemas).
- `GET /api/v1/mcp/servers/{server_id}/prompts`: List registered prompt templates.
- `POST /api/v1/mcp/servers/{server_id}/tools/{tool_name}/execute`: Execute tool with argument validation and audit logging.
- `GET /api/v1/mcp/logs`: Retrieve audit trail of tool invocations (Admin only).
