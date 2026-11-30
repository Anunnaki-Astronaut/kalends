"""Kalends unified plugin registration for Hermes."""

try:
    from .kalends.schemas import SCHEMAS
    from .kalends.tools import HANDLERS
except ImportError:
    if __package__:
        raise
    from kalends.schemas import SCHEMAS
    from kalends.tools import HANDLERS


def register(ctx):
    for name, schema in SCHEMAS.items():
        ctx.register_tool(
            name=name,
            toolset="kalends",
            schema=schema,
            handler=HANDLERS[name],
            emoji="📅",
        )
