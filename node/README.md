# Ltd24 agent API (Node.js, no dependencies)

Live at https://ltd24.co.uk/api — REST API (`/v1`), MCP server (`/mcp`, Streamable HTTP), OAuth 2.0 (`/oauth/*`), NLWeb (`/ask`).
Docs: https://ltd24.co.uk/developers.html · OpenAPI: https://ltd24.co.uk/openapi.json

Run locally:

    PATH_PREFIX= BASE_URL=http://localhost:3000 node app.js

`plans.json` (prices) is generated from the pricing pages of ltd24.co.uk and is not committed here.
Deployed as a cPanel "Setup Node.js App" application (app root `~/ltd24-api`, URL `ltd24.co.uk/api`).
