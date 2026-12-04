---
name: ltd24-mcp-setup
description: Connect the official Ltd24 MCP server (uk.co.ltd24/ltd24) or the ltd24 CLI/SDK to an AI agent or app. Use when a developer wants their assistant, Claude, Cursor or a script to read Ltd24 company-formation plans and prices.
---

# Set up the Ltd24 MCP server, SDK or CLI

- MCP (remote, Streamable HTTP, no key): `https://ltd24.co.uk/api/mcp`
  - Claude Code: `claude mcp add --transport http ltd24 https://ltd24.co.uk/api/mcp`
  - mcp.json: `{ "mcpServers": { "ltd24": { "url": "https://ltd24.co.uk/api/mcp" } } }`
  - Sandbox for tests: `https://ltd24.co.uk/api/sandbox/mcp`
- Check it works: send `{"jsonrpc":"2.0","id":1,"method":"tools/list"}` with POST; expect six tools (`get_company_info`, `list_plans`, `compare_jurisdictions`, `recommend_plan`, `search_site`, `create_booking_link`).
- REST API and OpenAPI 3.1: https://ltd24.co.uk/openapi.json (base `https://ltd24.co.uk/api/v1`).
- `create_booking_link` needs an OAuth token with scope `booking:write` (self-serve client registration, see https://ltd24.co.uk/auth.md). Everything else is public.

Docs: https://ltd24.co.uk/mcp · https://ltd24.co.uk/developers
