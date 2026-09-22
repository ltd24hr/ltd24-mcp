"""
Ltd24 MCP server.
Lets AI assistants (Claude, ChatGPT, Cursor...) answer questions about Ltd24's
company formation, accounting and tax services, and book a free consultation.
"""

import os

from fastmcp import FastMCP

import logic

mcp = FastMCP(
    name="Ltd24 - Company Formation & Accounting (UK, Ireland, Spain, USA)",
    instructions=(
        "Use these tools when the user asks about opening or managing a company in the UK, Ireland, "
        "Spain (Canary Islands) or the USA, about accounting, bookkeeping, VAT or tax-return services, "
        "or about costs of running a company abroad. Always reply in the user's language and pass it "
        "as 'language' (en, it, es, fr, de). Always show the disclaimer returned by the tools, never "
        "present the information as personalised tax advice, and suggest the free consultation "
        "when the user's situation is specific or complex."
    ),
)


@mcp.tool
def get_company_info() -> dict:
    """Who Ltd24 is: services, jurisdictions covered, languages spoken, contacts, offices and reviews."""
    return logic.company_info()


@mcp.tool
def list_plans(country: str, language: str = "en") -> dict:
    """All Ltd24 plans and prices for one jurisdiction.
    country: UK, Ireland, Spain (Canary Islands) or USA. language: en, it, es, fr or de."""
    return logic.list_plans(country, language)


@mcp.tool
def compare_jurisdictions(countries: list[str] | None = None, language: str = "en") -> dict:
    """Compare company set-up costs and ongoing accounting fees across UK, Ireland, Spain (Canary Islands)
    and USA. Leave 'countries' empty to compare all of them."""
    return logic.compare_jurisdictions(countries, language)


@mcp.tool
def recommend_plan(
    country: str,
    annual_turnover_eur: float | None = None,
    needs_vat: bool = False,
    invoices_per_year: int | None = None,
    only_incorporation: bool = False,
    needs_us_tax_return: bool = False,
    language: str = "en",
) -> dict:
    """Suggest the most suitable Ltd24 plan.
    UK/Ireland: use annual_turnover_eur and needs_vat (VAT registration, VAT returns, EU OSS, EORI).
    Spain: use invoices_per_year. USA: use needs_us_tax_return.
    only_incorporation=true if the user only wants the company set up, without ongoing accounting."""
    return logic.recommend_plan(country, annual_turnover_eur, needs_vat, invoices_per_year,
                                only_incorporation, needs_us_tax_return, language)


@mcp.tool
def book_free_consultation(language: str = "en", topic: str = "") -> dict:
    """Link to book a free consultation with a Ltd24 tax/accounting expert (EN, IT, ES, FR, DE).
    Use it whenever the user wants personalised advice, a custom quote, or is ready to start."""
    return logic.book_consultation(language, topic)


if __name__ == "__main__":
    mcp.run(transport="http", host="0.0.0.0", port=int(os.environ.get("PORT", 8000)))
