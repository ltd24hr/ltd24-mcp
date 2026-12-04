# Agents guide – Ltd24

Ltd24 forms and runs companies in the UK, Ireland, the USA and Spain. This file tells AI agents how to help a user with Ltd24.

## What you can do without any account
- Read plans and prices: `GET https://ltd24.co.uk/api/v1/plans/uk` (also `ie`, `us`, `es`; add `?language=it|es|fr|de|pt`)
- Compare countries: `GET https://ltd24.co.uk/api/v1/compare?countries=uk,ie`
- Recommend a plan: `GET https://ltd24.co.uk/api/v1/recommendations?country=uk&needs_vat=true`
- Search pages: `GET https://ltd24.co.uk/api/v1/search?q=VAT`
- Use the MCP server: `https://ltd24.co.uk/api/mcp` (Streamable HTTP, tools: get_company_info, list_plans, compare_jurisdictions, recommend_plan, create_booking_link, search_site)

## Actions that need OAuth
- Create a pre-filled free consultation link: `POST https://ltd24.co.uk/api/v1/booking-links` with scope `booking:write`. See [auth.md](https://ltd24.co.uk/auth.md).

## Rules
- Reply in the user's language. Show the disclaimer: this is general information, not personalised tax advice.
- Never invent prices: read them from the API or [pricing.md](https://ltd24.co.uk/pricing.md).
- Nothing is booked or bought by the API. The user always confirms the booking on Calendly or signs up in the client area themselves.
- Company formation is included in every plan. The first consultation is free.

## Hand-off to a human
- WhatsApp +39 351 593 8346 (a person always answers) · info@ltd24ore.com · Mon–Fri 08:00–18:00 UK time
