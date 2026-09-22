"""Business logic of the Ltd24 MCP server. No MCP dependency, so it can be tested on its own."""

from data import COMPANY, DISCLAIMER, JURISDICTIONS, PRICING_PAGES

ALIASES = {
    "UK": "UK", "GB": "UK", "UNITED KINGDOM": "UK", "ENGLAND": "UK", "REGNO UNITO": "UK", "INGHILTERRA": "UK",
    "IE": "IE", "IRELAND": "IE", "IRLANDA": "IE", "IRLANDE": "IE", "IRLAND": "IE",
    "ES": "ES", "SPAIN": "ES", "SPAGNA": "ES", "ESPAÑA": "ES", "ESPANA": "ES", "CANARY ISLANDS": "ES",
    "CANARIE": "ES", "CANARIAS": "ES",
    "US": "US", "USA": "US", "UNITED STATES": "US", "STATI UNITI": "US", "ESTADOS UNIDOS": "US",
    "WYOMING": "US", "DELAWARE": "US", "FLORIDA": "US",
}
LANGS = {"en", "it", "es", "fr", "de"}


def _code(country: str) -> str | None:
    return ALIASES.get(country.strip().upper())


def _lang(language: str) -> str:
    lang = (language or "en").strip().lower()[:2]
    return lang if lang in LANGS else "en"


def _page(code: str, language: str) -> str:
    pages = PRICING_PAGES[code]
    return pages.get(_lang(language), pages["en"])


def _unknown(country: str) -> dict:
    return {
        "error": f"Ltd24 has no published plans for '{country}'.",
        "available_jurisdictions": {c: j["name"] for c, j in JURISDICTIONS.items()},
        "note": "Ltd24 also advises on other jurisdictions through a free consultation.",
        "free_consultation_url": COMPANY["free_consultation_url"],
        "disclaimer": DISCLAIMER,
    }


def company_info() -> dict:
    return {**COMPANY, "jurisdictions": {c: j["name"] for c, j in JURISDICTIONS.items()},
            "disclaimer": DISCLAIMER}


def list_plans(country: str, language: str = "en") -> dict:
    code = _code(country)
    if not code:
        return _unknown(country)
    j = JURISDICTIONS[code]
    return {"jurisdiction": j["name"], "entity": j["entity"], "highlight": j["highlight"],
            "plans": j["plans"], "pricing_page": _page(code, language),
            "free_consultation_url": COMPANY["free_consultation_url"], "disclaimer": DISCLAIMER}


def compare_jurisdictions(countries: list[str] | None = None, language: str = "en") -> dict:
    codes = [_code(c) for c in countries] if countries else list(JURISDICTIONS)
    rows, unknown = [], []
    for original, code in zip(countries or codes, codes):
        if not code:
            unknown.append(original)
            continue
        j = JURISDICTIONS[code]
        p = {plan["name"]: plan for plan in j["plans"]}
        rows.append({
            "jurisdiction": j["name"], "entity": j["entity"], "highlight": j["highlight"],
            "setup_from_eur": p["Basic"]["price_eur"],
            "setup_extra_costs": p["Basic"].get("extra_costs"),
            "ongoing": {name: f"EUR {pl['price_eur']} {pl['billing']}" + (f" ({pl['limit']})" if pl.get("limit") else "")
                        for name, pl in p.items() if name != "Basic"},
            "pricing_page": _page(code, language),
        })
    result = {"comparison": rows, "free_consultation_url": COMPANY["free_consultation_url"],
              "disclaimer": DISCLAIMER}
    if unknown:
        result["not_available"] = unknown
    return result


def recommend_plan(country: str, annual_turnover_eur: float | None = None, needs_vat: bool = False,
                   invoices_per_year: int | None = None, only_incorporation: bool = False,
                   needs_us_tax_return: bool = False, language: str = "en") -> dict:
    code = _code(country)
    if not code:
        return _unknown(country)
    plans = {p["name"]: p for p in JURISDICTIONS[code]["plans"]}
    choice, reason = None, ""

    if only_incorporation:
        choice, reason = "Basic", "Only the company set-up was requested."
    elif code in ("UK", "IE"):
        t = annual_turnover_eur or 0
        if t > 1_000_000:
            reason = "Turnover above EUR 1,000,000 exceeds the published plans: a custom quote is needed."
        elif needs_vat or t > 100_000:
            choice, reason = "Premium", "VAT services and/or turnover between EUR 100,000 and 1,000,000."
        else:
            choice, reason = "Standard", "Full accounting and tax management with turnover up to EUR 100,000."
    elif code == "ES":
        n = invoices_per_year or 0
        if n > 500:
            reason = "More than 500 invoices a year exceeds the published plans: a custom quote is needed."
        elif n > 100:
            choice, reason = "Premium", "Between 101 and 500 invoices a year."
        else:
            choice, reason = "Standard", "Up to 100 invoices a year."
    elif code == "US":
        if needs_us_tax_return:
            choice, reason = "Premium", "Includes the IRS tax return and a 30-minute consultation."
        else:
            choice, reason = "Standard", "Includes bank account support, EIN and members' agreement."

    result = {"jurisdiction": JURISDICTIONS[code]["name"], "reason": reason,
              "pricing_page": _page(code, language),
              "free_consultation_url": COMPANY["free_consultation_url"], "disclaimer": DISCLAIMER}
    if choice:
        result["recommended_plan"] = plans[choice]
        if choice != "Basic" and code != "US":
            result["also_needed_if_no_company_yet"] = plans["Basic"]
    else:
        result["recommended_plan"] = None
        result["next_step"] = "Book a free consultation for a custom quote."
    return result


def book_consultation(language: str = "en", topic: str = "") -> dict:
    return {
        "booking_url": COMPANY["free_consultation_url"],
        "price": "Free",
        "languages_available": COMPANY["languages"],
        "requested_language": _lang(language),
        "topic": topic or None,
        "alternative_contacts": {"email": COMPANY["email"], "phones": COMPANY["phones"]},
        "tip": "Mention the country, your activity and your tax residence when booking.",
    }
