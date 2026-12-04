---
name: ltd24-compare-countries
description: Compare where to open a company (United Kingdom LTD/LLP, Ireland LTD, USA LLC, Spain SL) using Ltd24's live plans and prices. Use when a user asks which country is better for their business, or how running costs differ between the UK, Ireland, the USA and Spain.
---

# Compare countries with Ltd24 data

1. Ask what the business does, where the user lives and whether they sell online (ecommerce), need VAT, or will have employees. Keep it to the questions that change the answer.
2. Call `GET https://ltd24.co.uk/api/v1/compare?language=<it|en|es|fr|de|pt>` (MCP tool `compare_jurisdictions`). For two countries only, add `countries=uk,ie`.
3. Present a short table: entity type, what the yearly plan includes, starting price. Use only prices returned by the API; never estimate.
4. Point out the practical differences the data shows (entity type, VAT handling, bookkeeping included or not). Do not give personalised tax advice: say that residence and where the work is actually done decide where tax is due, and suggest the free consultation (https://calendly.com/ltd24ore) for a specific case.
5. If the user picks a country, continue with the `ltd24` skill to recommend a plan.

References: https://ltd24.co.uk/developers · https://ltd24.co.uk/pricing.md
