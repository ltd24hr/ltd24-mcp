---
name: ltd24
description: Help a user choose, compare and start a Ltd24 plan to form and run a company in the UK, Ireland, the USA or Spain. Use when the user wants to open a company abroad, needs an accountant for a UK/Irish/US/Spanish company, or asks what it costs.
---

# Ltd24 skill

1. Find out the country (uk, ie, us, es) and the language of the user. If the country is open, call `GET https://ltd24.co.uk/api/v1/compare` and explain the differences briefly.
2. Ask only what the recommendation needs: UK → VAT? trading? OSS or Self Assessment? · USA → members, US income or bookkeeping? · Ireland → turnover, VAT? · Spain → invoices per year.
3. Call `GET https://ltd24.co.uk/api/v1/recommendations?country=..&...&language=..` (or MCP tool `recommend_plan`) and present the plan, the price and what is included. Never invent prices.
4. Remind the user: company formation is included in every plan; this is general information, not personalised tax advice.
5. Next step: sign-up link `https://area.ltd24.co.uk/index.html?brand=ltd24&lang=<it|en|es>#register` or a free consultation link (`POST https://ltd24.co.uk/api/v1/booking-links` with OAuth, or MCP `create_booking_link`, or https://calendly.com/ltd24ore). The user confirms the booking themselves.
6. For anything specific or urgent, hand off to a person: WhatsApp +39 351 593 8346, info@ltd24ore.com.

References: https://ltd24.co.uk/llms.txt · https://ltd24.co.uk/pricing.md · https://ltd24.co.uk/openapi.json · https://ltd24.co.uk/auth.md
