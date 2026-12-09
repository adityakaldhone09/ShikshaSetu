"""Security, authorization, input validation, and audit logging for MCP tools."""

from __future__ import annotations

import logging
import re
from typing import Any, Dict, List, Optional
from jsonschema import Draft7Validator, ValidationError

logger = logging.getLogger(__name__)

# Dangerous input patterns to block across all tool arguments (path traversal, shell injection)
DANGEROUS_PATTERNS = [
    re.compile(r"\.\./"),               # Path traversal Unix
    re.compile(r"\.\.\\"),              # Path traversal Windows
    re.compile(r"[;&|`$><]"),           # Shell metacharacters
    re.compile(r"\b(rm|cat|kill|exec|eval|sh|bash|powershell|cmd)\b", re.IGNORECASE),
]

# Sensitive or destructive tool prefixes that require human confirmation
SENSITIVE_PREFIXES = (
    "delete_",
    "remove_",
    "archive_",
    "reindex_",
    "modify_user",
    "assign_role",
    "drop_",
    "purge_",
)


class MCPSecurityError(Exception):
    """Raised when an MCP security policy is violated."""
    def __init__(self, message: str, code: str = "SECURITY_VIOLATION"):
        self.message = message
        self.code = code
        super().__init__(message)


def sanitize_input_values(data: Any) -> None:
    """
    Recursively inspect string values in data to prevent command injection,
    shell execution tokens, or directory traversal.
    """
    if isinstance(data, str):
        for pattern in DANGEROUS_PATTERNS:
            if pattern.search(data):
                logger.warning("Dangerous pattern detected in tool argument: %s", data[:50])
                raise MCPSecurityError(
                    "Potentially dangerous characters detected in tool argument.",
                    code="UNSAFE_INPUT",
                )
    elif isinstance(data, dict):
        for k, v in data.items():
            if not isinstance(k, str) or len(k) > 100:
                raise MCPSecurityError("Invalid argument key", code="INVALID_ARG_KEY")
            sanitize_input_values(v)
    elif isinstance(data, list):
        for item in data:
            sanitize_input_values(item)


def validate_input_schema(arguments: Dict[str, Any], schema: Dict[str, Any]) -> None:
    """
    Validate tool arguments against JSON Schema.
    """
    if not schema:
        return

    # Check for dangerous inputs first
    sanitize_input_values(arguments)

    try:
        validator = Draft7Validator(schema)
        errors = list(validator.iter_errors(arguments))
        if errors:
            err_msg = "; ".join(f"{e.json_path or 'root'}: {e.message}" for e in errors[:3])
            raise MCPSecurityError(f"Input validation error: {err_msg}", code="SCHEMA_VALIDATION_FAILED")
    except MCPSecurityError:
        raise
    except Exception as exc:
        logger.warning("Schema validation exception: %s", exc)
        raise MCPSecurityError(f"Failed to validate input schema: {exc}", code="SCHEMA_VALIDATION_ERROR")


def check_tool_permission(user_role: str, allowed_roles: List[str]) -> bool:
    """
    Check if the user's role is allowed to access the tool.
    Roles: OFFICIAL, TRAINER, ADMIN. (EMPLOYEE is alias for OFFICIAL).
    """
    normalized_role = (user_role or "").strip().upper()
    if normalized_role == "EMPLOYEE":
        normalized_role = "OFFICIAL"

    normalized_allowed = [r.strip().upper() for r in allowed_roles]
    if "EMPLOYEE" in normalized_allowed and "OFFICIAL" not in normalized_allowed:
        normalized_allowed.append("OFFICIAL")

    # ADMIN can execute any tool unless restricted
    if normalized_role == "ADMIN":
        return True

    return normalized_role in normalized_allowed


def is_sensitive_action(tool_name: str, explicitly_flagged: bool = False) -> bool:
    """
    Determine whether a tool invocation requires human approval before proceeding.
    """
    if explicitly_flagged:
        return True
    return any(tool_name.lower().startswith(prefix) for prefix in SENSITIVE_PREFIXES)


def mask_sensitive_logs(arguments: Dict[str, Any]) -> Dict[str, Any]:
    """
    Mask passwords, tokens, and personal credentials before persisting to execution logs.
    """
    sensitive_keys = {"password", "token", "secret", "api_key", "authorization", "ssn", "aadhaar"}
    masked = {}
    for k, v in arguments.items():
        if any(sk in k.lower() for sk in sensitive_keys):
            masked[k] = "***REDACTED***"
        elif isinstance(v, dict):
            masked[k] = mask_sensitive_logs(v)
        else:
            masked[k] = v
    return masked
