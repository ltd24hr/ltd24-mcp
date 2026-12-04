# ltd24 – official Ltd24 SDK and CLI

JavaScript SDK and command-line tool for the [Ltd24 public API](https://ltd24.co.uk/developers): company formation and accounting plans, prices and comparisons for the **United Kingdom, Ireland, the USA and Spain**. Free; reading needs no key. Published by 24 Tax and Consulting Ltd (Ltd24), the firm behind [ltd24.co.uk](https://ltd24.co.uk).

## CLI

```bash
npx ltd24 plans uk --lang=it
npx ltd24 compare uk,ie
npx ltd24 recommend uk needs_vat=true trading=true
npx ltd24 search "confirmation statement"
npx ltd24 mcp
```

## SDK

```js
const { Ltd24 } = require('ltd24');
const api = new Ltd24({ language: 'en' });          // { sandbox: true } for tests
const uk = await api.plans('uk');
const best = await api.recommend({ country: 'uk', needs_vat: true });
for await (const article of api.searchAll('VAT')) console.log(article.url);
```

Methods: `company()`, `jurisdictions()`, `plans(country)`, `compare(countries?)`, `recommend(facts)`, `search(q, {limit, cursor})`, `searchAll(q)`, `ask(text)`, `reviews()`, `bookingLink(input)` (OAuth scope `booking:write`). Errors throw `Ltd24Error` with the RFC 9457 problem details in `.problem`.

## MCP server

Remote MCP server (Streamable HTTP): `https://ltd24.co.uk/api/mcp` – registry name `uk.co.ltd24/ltd24`. See [ltd24.co.uk/mcp](https://ltd24.co.uk/mcp).

Information returned is general, not personalised tax advice. For a specific case, book the free consultation at [ltd24.co.uk](https://ltd24.co.uk).
