from typing import Optional

from mcp.server.fastmcp import FastMCP

from mcp_servers.providers.transport import compare_transport

mcp = FastMCP("transport")


@mcp.tool()
def compare_transport_options(
    origin: str,
    destination: str,
    travelers: int = 1,
    start_date: Optional[str] = None,
    via_routes: Optional[list[list[str]]] = None,
) -> dict:
    """Compares live trains (direct or multi-leg via transit hubs), bus, cab, self-drive and flight between two Indian cities."""
    return compare_transport(
        origin,
        destination,
        travelers,
        start_date=start_date,
        via_routes=via_routes,
    )


if __name__ == "__main__":
    mcp.run()
