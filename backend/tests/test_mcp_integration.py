"""Tests for Model Context Protocol (MCP) Integration and AI Tools endpoints."""

import pytest
from starlette.testclient import TestClient

from app.main import create_app
from app.auth.security import create_access_token
from app.mcp.registry import get_mcp_registry
from app.mcp.security import MCPSecurityError, sanitize_input_values, validate_input_schema


@pytest.fixture
def mcp_registry():
    from app.mcp.registry import MCPRegistry
    # Create fresh registry without DB requirement for unit testing
    return MCPRegistry(database=None)


@pytest.fixture
def client(database):
    from app.main import app
    app.state.database = database
    with TestClient(app) as test_client:
        yield test_client


@pytest.mark.anyio
async def test_mcp_server_discovery(mcp_registry):
    """Verify that default MCP servers are registered and discoverable."""
    servers = await mcp_registry.list_servers()
    server_ids = [s.server_id for s in servers]
    assert "shikshasetu-core" in server_ids
    assert "igot-karmayogi" in server_ids
    assert "nssta-training" in server_ids


@pytest.mark.anyio
async def test_mcp_connect_and_tool_discovery(mcp_registry):
    """Verify connecting to shikshasetu-core discovers tools, resources, and prompts."""
    server = await mcp_registry.connect_server("shikshasetu-core")
    assert server.status == "connected"
    assert server.tools_count >= 4
    assert server.resources_count >= 1
    assert server.prompts_count >= 1

    tools = await mcp_registry.list_tools(server_id="shikshasetu-core")
    tool_names = [t.name for t in tools]
    assert "calculate_skill_gap" in tool_names
    assert "search_competency_framework" in tool_names
    assert "get_competency_details" in tool_names


@pytest.mark.anyio
async def test_mcp_tool_execution_success(mcp_registry):
    """Verify executing calculate_skill_gap returns structured computation."""
    user = {"_id": "user123", "access_role": "OFFICIAL"}
    response = await mcp_registry.execute_tool(
        server_id="shikshasetu-core",
        tool_name="calculate_skill_gap",
        arguments={
            "current_level": 1,
            "required_level": 3,
            "competency_code": "STAT-SAMPLING",
        },
        user=user,
    )
    assert response.status == "completed"
    assert response.result is not None
    data = response.result.get("result", {})
    assert data.get("gap_size") == 2
    assert data.get("severity") == "HIGH"
    assert data.get("estimated_learning_hours") == 30


@pytest.mark.anyio
async def test_mcp_sensitive_action_requires_approval(mcp_registry):
    """Verify sensitive actions like reindex_curriculum are gated by human approval."""
    admin_user = {"_id": "admin1", "access_role": "ADMIN"}

    # Attempt without approval
    res_unapproved = await mcp_registry.execute_tool(
        server_id="shikshasetu-core",
        tool_name="reindex_curriculum",
        arguments={"confirm": True},
        user=admin_user,
        user_approved=False,
    )
    assert res_unapproved.status == "requires_approval"
    assert res_unapproved.requires_approval is True

    # Attempt with human approval confirmed
    res_approved = await mcp_registry.execute_tool(
        server_id="shikshasetu-core",
        tool_name="reindex_curriculum",
        arguments={"confirm": True},
        user=admin_user,
        user_approved=True,
    )
    assert res_approved.status == "completed"


@pytest.mark.anyio
async def test_mcp_role_authorization_rejection(mcp_registry):
    """Verify role rejection when an unauthorized role tries to invoke an admin tool."""
    learner_user = {"_id": "learner1", "access_role": "OFFICIAL"}

    with pytest.raises(MCPSecurityError) as exc_info:
        await mcp_registry.execute_tool(
            server_id="shikshasetu-core",
            tool_name="reindex_curriculum",
            arguments={"confirm": True},
            user=learner_user,
            user_approved=True,
        )
    assert "Forbidden" in str(exc_info.value)


def test_mcp_security_sanitization():
    """Verify dangerous path traversal and shell injection patterns are blocked."""
    with pytest.raises(MCPSecurityError):
        sanitize_input_values({"file": "../../etc/passwd"})

    with pytest.raises(MCPSecurityError):
        sanitize_input_values({"cmd": "test; rm -rf /"})


def test_mcp_api_routes(client, database):
    """Verify FastAPI routes for MCP servers and tools."""
    from app.core.config import get_settings
    settings = get_settings()

    # Ensure test user exists in database
    user_doc = {
        "_id": "test_officer_mcp",
        "username": "officer_mcp",
        "email": "officer_mcp@gov.in",
        "access_role": "OFFICIAL",
        "status": "active",
    }
    database.users.replace_one({"_id": "test_officer_mcp"}, user_doc, upsert=True)

    token = create_access_token("test_officer_mcp", settings)
    headers = {"Authorization": f"Bearer {token}"}

    # 1. GET /api/v1/mcp/servers
    res = client.get("/api/v1/mcp/servers", headers=headers)
    assert res.status_code == 200
    servers = res.json()
    assert len(servers) >= 3

    # 2. POST /api/v1/mcp/servers/shikshasetu-core/connect
    res_conn = client.post("/api/v1/mcp/servers/shikshasetu-core/connect", headers=headers)
    assert res_conn.status_code == 200
    assert res_conn.json()["status"] == "connected"

    # 3. GET /api/v1/mcp/servers/shikshasetu-core/tools
    res_tools = client.get("/api/v1/mcp/servers/shikshasetu-core/tools", headers=headers)
    assert res_tools.status_code == 200
    tools = res_tools.json()
    assert len(tools) >= 4

    # 4. POST execute calculate_skill_gap
    exec_payload = {
        "arguments": {
            "current_level": 2,
            "required_level": 3,
            "competency_code": "STAT-SURVEY",
        },
        "user_approved": False,
    }
    res_exec = client.post(
        "/api/v1/mcp/servers/shikshasetu-core/tools/calculate_skill_gap/execute",
        json=exec_payload,
        headers=headers,
    )
    assert res_exec.status_code == 200
    exec_data = res_exec.json()
    assert exec_data["status"] == "completed"
    assert exec_data["result"]["result"]["gap_size"] == 1


def test_rag_explore_endpoint(client, database):
    """Verify RAG Explorer API returns retrieved passages and LLM context preview."""
    from app.core.config import get_settings
    settings = get_settings()

    user_doc = {
        "_id": "test_rag_user",
        "username": "rag_user",
        "email": "rag_user@gov.in",
        "access_role": "OFFICIAL",
        "status": "active",
    }
    database.users.replace_one({"_id": "test_rag_user"}, user_doc, upsert=True)

    token = create_access_token("test_rag_user", settings)
    headers = {"Authorization": f"Bearer {token}"}

    payload = {
        "query": "Sampling design and survey methodology",
        "top_k": 3,
        "search_mode": "hybrid",
    }
    res = client.post("/api/v1/rag/explore", json=payload, headers=headers)
    assert res.status_code == 200
    data = res.json()
    assert "query" in data
    assert "passages" in data
    assert "llm_context_preview" in data
    assert "retrieval_ms" in data
