> **Live now:** the production server is the Node.js version in `node/`, running at `https://ltd24.co.uk/api/mcp` (MCP) and `https://ltd24.co.uk/api/v1` (REST). The Python version below is the original prototype.

# Ltd24 MCP server — developer notes

Public, read-only MCP server (no auth, no personal data) that exposes Ltd24's plans and prices
to AI assistants. Python + FastMCP, Streamable HTTP transport, endpoint `/mcp`.

## Files
- `data.py` — all prices, plans, links, contacts. The owner updates only this file.
- `logic.py` — pure functions (no MCP dependency).
- `server.py` — MCP tool definitions.

## Tools
`get_company_info`, `list_plans`, `compare_jurisdictions`, `recommend_plan`, `book_free_consultation`.

## Run locally
    pip install -r requirements.txt
    python server.py            # http://localhost:8000/mcp
    npx @modelcontextprotocol/inspector   # test the tools

## Deploy (suggested)
1. Deploy the Dockerfile on Render / Railway / Fly.io / Cloudflare (or any VPS). Uses `$PORT` if set.
2. Point `mcp.ltd24.co.uk` to it (HTTPS required). Public URL: `https://mcp.ltd24.co.uk/mcp`.
3. Test by adding it as a custom connector in Claude (Settings → Connectors) and in ChatGPT.
4. Publish to the official MCP Registry (registry.modelcontextprotocol.io) and to directories
   such as Smithery, mcp.so and PulseMCP.
5. Optional: add basic request logging (tool name + language only, no personal data) so the owner
   can see how often it is used, and a UTM parameter on the Calendly/pricing links
   (e.g. `?utm_source=mcp`) to measure leads.

## Before going live
- Owner must re-check every price in `data.py` against the website.
- Known inconsistencies on the website worth fixing: contact mailto links point to
  info@gasystems.ca; footer links mix ltd24ore.com and ltd24.co.uk; Spain/USA pages contain
  Italian/Spanish words in the English version; no Italian pricing page for Ireland.


## SDK, CLI and skills

- `sdk/` – the `ltd24` npm package: JavaScript SDK (`require('ltd24')`) and CLI (`npx ltd24 plans uk`). Published to npm by `.github/workflows/publish-npm.yml` when the repository secret `NPM_TOKEN` is set.
- `skills/` – agent skills (SKILL.md) for skills.sh: `ltd24`, `ltd24-compare-countries`, `ltd24-mcp-setup`. Install with `npx skills add ltd24hr/ltd24-mcp`.
- `server.json` – entry in the official MCP Registry (`uk.co.ltd24/ltd24`).
