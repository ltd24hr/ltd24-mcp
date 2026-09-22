"""
Ltd24 data: plans, prices and contacts.
Source: https://ltd24.co.uk/pricing-uk/, /pricing-irland/, /pricing-spain/, /pricing-usa/
(read on 22 September 2026).

>>> THIS IS THE ONLY FILE TO EDIT WHEN PRICES OR SERVICES CHANGE. <<<
"""

LAST_UPDATED = "2026-09-22"

COMPANY = {
    "name": "Ltd24",
    "website": "https://ltd24.co.uk/",
    "tagline": "Accounting, bookkeeping, tax and company formation across multiple jurisdictions",
    "languages": ["English", "Italiano", "Español", "Français", "Deutsch"],
    "facts": {
        "clients": "1000+",
        "years_of_experience": 10,
        "countries_served": 28,
        "trustpilot": "4.8/5 (60 reviews) - https://uk.trustpilot.com/review/ltd24ore.com",
        "professional_bodies_shown_on_site": ["AAT", "ACCA", "ICAEW"],
    },
    "services": [
        "Company formation (UK, Ireland, Spain - Canary Islands, USA)",
        "Bookkeeping and accounting",
        "Tax returns and tax payments",
        "VAT registration and VAT returns (incl. VAT OSS)",
        "Tax audits",
        "Business and tax planning",
        "Bank account opening assistance",
        "Advice on choosing a jurisdiction, with full compliance",
    ],
    "free_consultation_url": "https://calendly.com/ltd24ore",
    "email": "info@ltd24ore.com",
    "phones": {"UK": "+44 7884 989297", "Ireland": "+353 89 985 8983", "Italy": "+39 351 593 8346"},
    "offices": {
        "UK": "24 Tax Suite 137b Westlink House, 981 Great West Road, Brentford, TW8 9DN, United Kingdom",
        "Ireland": "The Black Church, St. Mary's Place, Dublin 7, D07 P4AX, Ireland",
        "USA": "30 N Gould St Ste R, Sheridan, WY 82801, USA",
    },
}

# Pricing pages per language (fallback to English when a translation does not exist)
PRICING_PAGES = {
    "UK": {
        "en": "https://ltd24.co.uk/pricing-uk/",
        "it": "https://ltd24.co.uk/it/prezzi-uk/",
        "es": "https://ltd24.co.uk/es/precios-uk/",
    },
    "IE": {
        "en": "https://ltd24.co.uk/pricing-irland/",
        "es": "https://ltd24.co.uk/es/precios-irlanda/",
        "fr": "https://ltd24.co.uk/fr/prix-irlande/",
        "de": "https://ltd24.co.uk/de/irland/",
    },
    "ES": {
        "en": "https://ltd24.co.uk/pricing-spain/",
        "it": "https://ltd24.co.uk/it/prezzi-spagna/",
        "es": "https://ltd24.co.uk/es/precios-espana/",
    },
    "US": {
        "en": "https://ltd24.co.uk/pricing-usa/",
        "it": "https://ltd24.co.uk/it/prezzi-stati-uniti/",
        "es": "https://ltd24.co.uk/es/precios-estados-unidos/",
    },
}

JURISDICTIONS = {
    "UK": {
        "name": "United Kingdom",
        "entity": "Private Limited Company (LTD)",
        "highlight": "One of the most streamlined company administration systems in Europe.",
        "plans": [
            {
                "id": "UK_BASIC", "name": "Basic", "price_eur": 500, "billing": "one-off",
                "includes": ["Company incorporation (LTD)", "Registered office for 12 months",
                             "Bank account opening support", "Tax number - activation code"],
                "buy_url": "https://dash.ltd24ore.com/buy/open_company",
            },
            {
                "id": "UK_STANDARD", "name": "Standard", "price_eur": 200, "billing": "monthly",
                "includes": ["Everything in Basic", "Invoicing software", "Bookkeeping and accounting",
                             "Tax return", "Company accounts", "Confirmation statement",
                             "Legal agreements", "Unlimited consulting by email and phone"],
                "limit": "Turnover up to EUR 100,000/year",
                "buy_url": "https://dash.ltd24ore.com",
            },
            {
                "id": "UK_PREMIUM", "name": "Premium", "price_eur": 300, "billing": "monthly",
                "includes": ["Everything in Standard", "VAT registration", "VAT returns", "VAT OSS",
                             "EORI number", "Premium support (reply within 24h)"],
                "limit": "Turnover up to EUR 1,000,000/year",
                "buy_url": "https://dash.ltd24ore.com",
            },
        ],
    },
    "IE": {
        "name": "Ireland",
        "entity": "Private Limited Company (LTD)",
        "highlight": "12.5% corporation tax rate on trading profits (as stated on the Ltd24 website).",
        "plans": [
            {
                "id": "IE_BASIC", "name": "Basic", "price_eur": 1000, "billing": "one-off",
                "includes": ["Company incorporation (LTD)", "Registered office for 12 months",
                             "Bank account opening support", "Tax Reference Number"],
                "buy_url": "https://buy.stripe.com/bIYeYL4ZK9Rm3WU5kz",
            },
            {
                "id": "IE_STANDARD", "name": "Standard", "price_eur": 300, "billing": "monthly",
                "includes": ["Everything in Basic", "Invoicing software", "Bookkeeping and accounting",
                             "Tax return", "Company accounts", "Financial statement", "Annual Return",
                             "Legal agreements", "Unlimited consulting by email and phone"],
                "limit": "Turnover up to EUR 100,000/year",
                "buy_url": "https://dash.ltd24ore.com",
            },
            {
                "id": "IE_PREMIUM", "name": "Premium", "price_eur": 500, "billing": "monthly",
                "includes": ["Everything in Standard", "VAT registration", "VAT returns", "VAT OSS",
                             "EORI number", "Premium support (reply within 24h)"],
                "limit": "Turnover up to EUR 1,000,000/year",
                "buy_url": "https://dash.ltd24ore.com",
            },
        ],
    },
    "ES": {
        "name": "Spain - Canary Islands",
        "entity": "Sociedad Limitada (SL)",
        "highlight": "Company set up in the Canary Islands, which use IGIC instead of mainland Spanish VAT.",
        "plans": [
            {
                "id": "ES_BASIC", "name": "Basic", "price_eur": 600, "billing": "one-off",
                "extra_costs": "Notary fees EUR 300 + VAT, paid separately",
                "includes": ["SL company name registration", "NIE application",
                             "Business bank account opening support", "Notary appointment for incorporation",
                             "Company NIF/CIF request", "Registered office for 12 months"],
                "buy_url": "https://dash.ltd24ore.com/buy/Planbasic",
            },
            {
                "id": "ES_STANDARD", "name": "Standard", "price_eur": 200, "billing": "monthly",
                "includes": ["Social Security registration of the SL director", "SL director's payroll",
                             "Quarterly filings and IGIC compliance", "Tax withholding management",
                             "Tax return", "Bookkeeping and accounting"],
                "limit": "Up to 100 invoices/year",
                "buy_url": "https://dash.ltd24ore.com/",
            },
            {
                "id": "ES_PREMIUM", "name": "Premium", "price_eur": 300, "billing": "monthly",
                "includes": ["Everything in Standard"],
                "limit": "Up to 500 invoices/year",
                "buy_url": "https://dash.ltd24ore.com/",
            },
        ],
    },
    "US": {
        "name": "United States",
        "entity": "Limited Liability Company (LLC) in Wyoming, Delaware or Florida",
        "highlight": "Pass-through taxation: profits flow to the members instead of being taxed at company level.",
        "plans": [
            {
                "id": "US_BASIC", "name": "Basic", "price_eur": 600, "billing": "one-off",
                "includes": ["LLC incorporation in Wyoming, Delaware or Florida (your choice)",
                             "Registered office for 12 months", "BOIR filing"],
                "buy_url": "https://dash.ltd24ore.com/buy/buy_open_companyLLC",
            },
            {
                "id": "US_STANDARD", "name": "Standard", "price_eur": 900, "billing": "one-off",
                "includes": ["Everything in Basic", "Bank account opening support", "EIN (tax ID)",
                             "Members' (operating) agreement"],
                "buy_url": "https://dash.ltd24ore.com/buy/PLANSTANDARDLLC",
            },
            {
                "id": "US_PREMIUM", "name": "Premium", "price_eur": 1800, "billing": "one-off",
                "includes": ["Everything in Standard", "IRS tax return", "30-minute consultation"],
                "buy_url": "https://dash.ltd24ore.com/buy/PLANPREMIUMLLC",
            },
        ],
    },
}

DISCLAIMER = (
    "General information about Ltd24 services and prices only - not personalised tax or legal advice. "
    "The right structure depends on residence, activity and other personal circumstances: "
    "book a free consultation with Ltd24 before deciding. Prices as published on ltd24.co.uk on "
    + LAST_UPDATED + "."
)
?utm_source=mcp
