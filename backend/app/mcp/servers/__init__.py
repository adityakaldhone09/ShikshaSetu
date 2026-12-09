"""Built-in MCP Servers for ShikshaSetu."""

from .shikshasetu_core import get_shikshasetu_core_server
from .igot_karmayogi import get_igot_karmayogi_server
from .nssta_training import get_nssta_training_server

__all__ = [
    "get_shikshasetu_core_server",
    "get_igot_karmayogi_server",
    "get_nssta_training_server",
]
