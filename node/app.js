/*
 * Ltd24 public agent API
 * - REST API v1 (public plans, prices, comparisons, recommendations)
 * - MCP server (Streamable HTTP, stateless JSON) at /mcp
 * - OAuth 2.0 authorization server (authorization code + PKCE, client credentials, refresh, revocation)
 * - NLWeb /ask endpoint
 * Public information only: no client data is read or stored.
 * No external dependencies (Node.js >= 16).
 */
'use strict';
const http = require('http');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { URL } = require('url');

const VERSION = '1.0.0';
const BASE = process.env.BASE_URL || 'https://ltd24.co.uk/api';
const ISSUER = process.env.ISSUER || 'https://ltd24.co.uk';
const PREFIX = process.env.PATH_PREFIX === undefined ? '/api' : process.env.PATH_PREFIX;
const SITE = 'https://ltd24.co.uk';
const DATA_DIR = path.join(__dirname, 'var');
try { fs.mkdirSync(DATA_DIR, { recursive: true }); } catch (e) {}

// ---------- secret for signing tokens ----------
const SECRET_FILE = path.join(DATA_DIR, 'secret.key');
let SECRET = process.env.TOKEN_SECRET;
if (!SECRET) {
  try { SECRET = fs.readFileSync(SECRET_FILE, 'utf8').trim(); } catch (e) {
    SECRET = crypto.randomBytes(32).toString('hex');
    try { fs.writeFileSync(SECRET_FILE, SECRET, { mode: 0o600 }); } catch (e2) {}
  }
}

// ---------- data ----------
const PLANS = JSON.parse(fs.readFileSync(path.join(__dirname, 'plans.json'), 'utf8'));
const LANGS = ['en', 'it', 'es', 'fr', 'de', 'pt'];
const SUFFIX = { it: '', en: '-en', es: '-es', fr: '-fr', de: '-de', pt: '-pt' };
const COUNTRIES = {
  uk: { code: 'uk', name: 'United Kingdom', entity: 'Private Limited Company (LTD) or LLP', aliases: ['uk', 'gb', 'united kingdom', 'england', 'britain', 'regno unito', 'reino unido', 'royaume-uni', 'vereinigtes königreich', 'inghilterra'] },
  ie: { code: 'ie', name: 'Ireland', entity: 'Private Limited Company (LTD)', aliases: ['ie', 'ireland', 'irlanda', 'irlande', 'irland', 'eire'] },
  us: { code: 'us', name: 'United States', entity: 'Limited Liability Company (LLC)', aliases: ['us', 'usa', 'united states', 'america', 'stati uniti', 'estados unidos', 'états-unis', 'etats-unis', 'eua', 'vereinigte staaten'] },
  es: { code: 'es', name: 'Spain (including the Canary Islands)', entity: 'Sociedad Limitada (SL)', aliases: ['es', 'spain', 'spagna', 'españa', 'espana', 'espagne', 'spanien', 'espanha', 'canary islands', 'canarie', 'canarias'] },
};
const BOOKING_URL = 'https://calendly.com/ltd24ore';
const WHATSAPP = 'https://wa.me/393515938346';
const DISCLAIMER = {
  en: 'General information about Ltd24 services and published prices only, not personalised tax or legal advice. Book a free consultation before deciding.',
  it: 'Informazioni generali sui servizi e sui prezzi pubblicati da Ltd24, non consulenza fiscale o legale personalizzata. Prenota una consulenza gratuita prima di decidere.',
  es: 'Información general sobre los servicios y precios publicados de Ltd24, no asesoramiento fiscal o legal personalizado. Reserva una consulta gratuita antes de decidir.',
  fr: 'Informations générales sur les services et tarifs publiés de Ltd24, pas un conseil fiscal ou juridique personnalisé. Réservez une consultation gratuite avant de décider.',
  de: 'Allgemeine Informationen zu den veröffentlichten Leistungen und Preisen von Ltd24, keine individuelle Steuer- oder Rechtsberatung. Buchen Sie vor einer Entscheidung eine kostenlose Beratung.',
  pt: 'Informação geral sobre os serviços e preços publicados da Ltd24, não aconselhamento fiscal ou jurídico personalizado. Marque uma consulta gratuita antes de decidir.',
};

function lang(l) { l = String(l || 'en').slice(0, 2).toLowerCase(); return LANGS.includes(l) ? l : 'en'; }
function country(c) {
  if (!c) return null;
  const s = String(c).trim().toLowerCase();
  for (const k of Object.keys(COUNTRIES)) if (COUNTRIES[k].aliases.includes(s)) return k;
  return null;
}
function pricingUrl(L) { return SITE + '/prezzi' + SUFFIX[L] + '.html'; }

function normPlan(p, k) {
  const price = {};
  if (p.custom) { price.type = 'quote'; price.text = [p.pb, p.pe].filter(Boolean).join(' '); }
  else if (p.ya) { price.type = 'yearly'; price.yearly_eur = p.ya; }
  else if (p.m) { price.type = 'subscription'; price.monthly_eur = p.m; price.yearly_eur = p.y; }
  else if (p.p) { price.type = /tailor|misura|medida|sur mesure|individuell|medida/i.test(p.p) ? 'quote' : (/one|una tantum|único|unique|einmal|único/i.test(p.per || '') ? 'one_off' : 'subscription'); price.text = (p.p + ' ' + (p.per || '')).trim(); const n = String(p.p).replace(/[^0-9]/g, ''); if (n) price.amount_eur = Number(n); }
  return {
    id: k + '-' + String(p.n).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
    name: p.n,
    tag: p.tag || null,
    for: p.for || p.sub || null,
    limits: p.lim || null,
    price,
    inherits: p.plus || null,
    includes: p.inc || [],
  };
}
function planData(k, L) {
  const d = PLANS.languages[L][k];
  const list = (d.plans || d.legacy || []).map(p => normPlan(p, k));
  return {
    country: k, country_name: COUNTRIES[k].name, entity: d.ent, summary: d.lead,
    currency: 'EUR', notes: d.note || null, plans: list,
    pricing_page: pricingUrl(L), updated: PLANS.updated,
  };
}

function companyInfo(L) {
  return {
    name: 'Ltd24', legal_name: '24 Tax and Consulting Ltd', company_number: '12326663', website: SITE + '/',
    description: 'International accounting firm: company formation, bookkeeping, tax returns and VAT for companies in the United Kingdom, Ireland, the United States and Spain, with a team that speaks your language.',
    jurisdictions: Object.values(COUNTRIES).map(c => ({ code: c.code, name: c.name, entity: c.entity })),
    languages: ['Italian', 'English', 'Spanish', 'French', 'German', 'Portuguese'],
    facts: { clients: '1,000+', years: 10, trustpilot: '4.8/5', registrations: ['Companies House Authorised Corporate Service Provider (ACSP)', 'AAT member'] },
    services: ['Company formation (included in every plan)', 'Bookkeeping and annual accounts', 'Corporation tax and company tax returns', 'VAT registration, VAT returns and EU OSS', 'Registered office and mail forwarding', 'Companies House identity verification and confirmation statements', 'Director Self Assessment', 'Bank account opening support'],
    contacts: { email: 'info@ltd24ore.com', customer_care: 'customercare@ltd24ore.com', whatsapp: '+39 351 593 8346', phone_uk: '+44 7884 989297', phone_ie: '+353 89 985 8983', hours: 'Mon–Fri 08:00–18:00 UK time' },
    offices: {
      uk: '24 Tax Suite 137b Westlink House, 981 Great West Road, Brentford, TW8 9DN, United Kingdom',
      ie: 'The Black Church, St. Mary\'s Place, Dublin 7, D07 P4AX, Ireland',
      us: '30 N Gould St Ste R, Sheridan, WY 82801, United States',
    },
    reviews_url: 'https://uk.trustpilot.com/review/ltd24ore.com',
    pricing_page: pricingUrl(L), free_consultation: BOOKING_URL, client_area: 'https://area.ltd24.co.uk/index.html?brand=ltd24',
    disclaimer: DISCLAIMER[L],
  };
}

function compare(list, L) {
  const ks = (list && list.length ? list.map(country) : Object.keys(COUNTRIES));
  if (ks.some(k => !k)) throw apiErr(400, 'invalid_country', 'Unknown country in "countries".', 'Use any of: uk, ie, us, es.');
  return {
    currency: 'EUR',
    jurisdictions: ks.map(k => {
      const d = planData(k, L);
      const prices = d.plans.map(p => p.price.monthly_eur || p.price.yearly_eur || p.price.amount_eur).filter(Boolean);
      return { country: k, country_name: d.country_name, entity: d.entity, summary: d.summary, notes: d.notes, plan_count: d.plans.length, cheapest_plan: d.plans.find(p => (p.price.monthly_eur || p.price.yearly_eur || p.price.amount_eur) === Math.min.apply(null, prices)) || null, plans: d.plans.map(p => ({ id: p.id, name: p.name, price: p.price })) };
    }),
    pricing_page: pricingUrl(L), disclaimer: DISCLAIMER[L],
  };
}

function recommend(q, L) {
  const k = country(q.country);
  if (!k) throw apiErr(400, 'invalid_country', 'Parameter "country" is missing or not supported.', 'Use one of: uk, ie, us, es.');
  const d = planData(k, L);
  const P = d.plans;
  const num = v => (v === undefined || v === null || v === '' ? null : Number(v));
  const bool = v => v === true || v === 'true' || v === '1' || v === 1;
  const turnover = num(q.annual_turnover_eur), invoices = num(q.invoices_per_year), members = num(q.members) || 1;
  let i = 0; const why = [];
  if (k === 'uk') {
    if (bool(q.needs_oss) || bool(q.needs_self_assessment)) { i = 3; why.push('EU OSS filings or director Self Assessment are included only in Custom.'); }
    else if (bool(q.needs_vat) || bool(q.ecommerce)) { i = 2; why.push('VAT registration and quarterly VAT returns need Complete + VAT.'); }
    else if (bool(q.trading) || (turnover !== null && turnover > 30000) || bool(q.registered_office)) { i = 1; why.push('A trading company benefits from a dedicated accountant, registered office and identity verification (Complete).'); }
    else { i = 0; why.push('Limited activity with only mandatory filings fits Essential.'); }
  } else if (k === 'us') {
    const bk = bool(q.needs_bookkeeping) || bool(q.us_income);
    if (members > 1) { i = bk ? 3 : 1; } else { i = bk ? 2 : 0; }
    why.push(members > 1 ? 'Multi-member LLC.' : 'Single-member LLC.');
    why.push(bk ? 'Ongoing business or US income needs bookkeeping.' : 'No US income: filings only.');
  } else if (k === 'ie') {
    if (bool(q.only_incorporation)) { i = 0; why.push('Formation only, you keep your own books.'); }
    else if (turnover !== null && turnover > 1000000) { i = 3; why.push('Turnover above €1,000,000 needs a tailored quote.'); }
    else if (bool(q.needs_vat) || (turnover !== null && turnover > 100000)) { i = 2; why.push('VAT or turnover above €100,000 needs Premium.'); }
    else { i = 1; why.push('Turnover up to €100,000 without VAT fits Standard.'); }
  } else if (k === 'es') {
    if (bool(q.only_incorporation)) { i = 0; why.push('Formation only.'); }
    else if (invoices !== null && invoices > 100) { i = Math.min(2, P.length - 1); why.push('More than 100 invoices a year.'); }
    else { i = Math.min(1, P.length - 1); why.push('Up to 100 invoices a year.'); }
  }
  i = Math.min(i, P.length - 1);
  return { country: k, recommended_plan: P[i], reasons: why, alternatives: P.filter((_, j) => j !== i).map(p => ({ id: p.id, name: p.name, price: p.price })), pricing_page: d.pricing_page, free_consultation: BOOKING_URL, disclaimer: DISCLAIMER[L] };
}

function bookingLink(b, L) {
  const u = new URL(BOOKING_URL);
  if (b.name) u.searchParams.set('name', String(b.name).slice(0, 100));
  if (b.email) u.searchParams.set('email', String(b.email).slice(0, 200));
  u.searchParams.set('utm_source', 'agent');
  const topic = b.topic ? String(b.topic).slice(0, 300) : '';
  if (topic) u.searchParams.set('a1', topic);
  return { booking_url: u.toString(), whatsapp_url: WHATSAPP + (topic ? '?text=' + encodeURIComponent(topic) : ''), language: L, note: 'The user completes the booking on Calendly; the first consultation is free. Nothing is booked until the user confirms.', disclaimer: DISCLAIMER[L] };
}

// ---------- search index for NLWeb /ask ----------
function searchIndex(L) {
  const docs = [];
  const ci = companyInfo(L);
  docs.push({ url: SITE + '/', name: 'Ltd24 – company formation and accounting abroad', description: ci.description, type: 'Organization', text: ci.description + ' ' + ci.services.join(' ') });
  for (const k of Object.keys(COUNTRIES)) {
    const d = planData(k, L);
    for (const p of d.plans) docs.push({ url: d.pricing_page, name: d.country_name + ' – ' + p.name, description: (p.for || '') + ' ' + JSON.stringify(p.price), type: 'Offer', text: [d.country_name, d.entity, p.name, p.for, p.limits, p.includes.join(' ')].join(' '), schema: { '@type': 'Offer', name: p.name, price: p.price.monthly_eur || p.price.yearly_eur || p.price.amount_eur || undefined, priceCurrency: 'EUR', areaServed: d.country_name } });
  }
  for (const [u, n, t] of [
    ['/servizi' + SUFFIX[L] + '.html', 'Services', 'company formation bookkeeping accounts tax returns VAT OSS EORI registered office'],
    ['/confronta' + SUFFIX[L] + '.html', 'Compare countries', 'compare UK Ireland USA Spain tax rates costs simulator'],
    ['/come-lavoriamo' + SUFFIX[L] + '.html', 'How we work', 'onboarding process accountant AI bookkeeping support WhatsApp'],
    ['/chi-siamo' + SUFFIX[L] + '.html', 'About Ltd24', 'team offices ACSP AAT reviews Trustpilot'],
    ['/blog' + SUFFIX[L] + '.html', 'Blog', 'guides articles UK company tax Companies House HMRC'],
  ]) docs.push({ url: SITE + u, name: n, description: t, type: 'WebPage', text: n + ' ' + t });
  return docs;
}
function ask(text, L, max) {
  const terms = String(text || '').toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter(w => w.length > 2);
  const docs = searchIndex(L).map(d => {
    const hay = (d.name + ' ' + d.text + ' ' + d.description).toLowerCase();
    let s = 0; for (const w of terms) if (hay.includes(w)) s += 1;
    for (const k of Object.keys(COUNTRIES)) if (terms.some(w => COUNTRIES[k].aliases.includes(w)) && d.name.toLowerCase().includes(COUNTRIES[k].name.toLowerCase().split(' ')[0])) s += 2;
    return Object.assign({ score: s }, d);
  }).filter(d => d.score > 0).sort((a, b) => b.score - a.score).slice(0, max || 10);
  return docs.map(d => ({ url: d.url, name: d.name, site: SITE, score: d.score, description: d.description, schema_object: d.schema || { '@type': d.type, name: d.name, url: d.url } }));
}

// ---------- tokens ----------
const b64u = b => Buffer.from(b).toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
const fromB64u = s => Buffer.from(String(s).replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8');
function sign(payload) { const body = b64u(JSON.stringify(payload)); const sig = b64u(crypto.createHmac('sha256', SECRET).update(body).digest()); return body + '.' + sig; }
function verify(tok, kind) {
  try {
    const [body, sig] = String(tok).split('.');
    const exp = b64u(crypto.createHmac('sha256', SECRET).update(body).digest());
    if (!sig || sig.length !== exp.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(exp))) return null;
    const p = JSON.parse(fromB64u(body));
    if (kind && p.typ !== kind) return null;
    if (p.exp && p.exp < Date.now() / 1000) return null;
    if (p.jti && isRevoked(p.jti)) return null;
    return p;
  } catch (e) { return null; }
}
const REVOKED_FILE = path.join(DATA_DIR, 'revoked.json');
let REVOKED = {}; try { REVOKED = JSON.parse(fs.readFileSync(REVOKED_FILE, 'utf8')); } catch (e) {}
function isRevoked(j) { return !!REVOKED[j]; }
function revoke(j, exp) { REVOKED[j] = exp || 0; const now = Date.now() / 1000; for (const k in REVOKED) if (REVOKED[k] && REVOKED[k] < now - 86400) delete REVOKED[k]; try { fs.writeFileSync(REVOKED_FILE, JSON.stringify(REVOKED)); } catch (e) {} }
const CLIENTS_FILE = path.join(DATA_DIR, 'clients.json');
let CLIENTS = {}; try { CLIENTS = JSON.parse(fs.readFileSync(CLIENTS_FILE, 'utf8')); } catch (e) {}
function saveClients() { try { fs.writeFileSync(CLIENTS_FILE, JSON.stringify(CLIENTS)); } catch (e) {} }
const SCOPES = { 'plans:read': 'Read Ltd24 plans, prices and comparisons', 'booking:write': 'Create free-consultation booking links on your behalf' };
function clientSecretFor(id) { return b64u(crypto.createHmac('sha256', SECRET).update('client:' + id).digest()); }

// ---------- HTTP helpers ----------
function apiErr(status, code, message, hint, extra) { const e = new Error(message); e.status = status; e.code = code; e.hint = hint; e.extra = extra; return e; }
const STATUS_TITLES = { 400: 'Bad Request', 401: 'Unauthorized', 403: 'Forbidden', 404: 'Not Found', 405: 'Method Not Allowed', 406: 'Not Acceptable', 409: 'Conflict', 413: 'Payload Too Large', 415: 'Unsupported Media Type', 422: 'Unprocessable Entity', 429: 'Too Many Requests', 500: 'Internal Server Error' };
function send(res, status, body, headers) {
  const h = Object.assign({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }, headers || {});
  const data = typeof body === 'string' ? body : JSON.stringify(body, null, 2);
  res.writeHead(status, h); res.end(data);
}
function sendErr(res, e, reqId) {
  const status = e.status || 500;
  const body = { type: SITE + '/developers.html#errors', title: STATUS_TITLES[status] || 'Error', status, code: e.code || 'internal_error', detail: e.message, hint: e.hint || 'See the API documentation at ' + BASE + '/docs', request_id: reqId };
  if (e.extra) Object.assign(body, e.extra);
  const headers = { 'Content-Type': 'application/problem+json; charset=utf-8' };
  if (status === 401) headers['WWW-Authenticate'] = 'Bearer realm="ltd24", resource_metadata="' + ISSUER + '/.well-known/oauth-protected-resource/api"' + (e.code === 'invalid_token' ? ', error="invalid_token"' : '');
  if (status === 405 && e.extra && e.extra.allow) headers.Allow = e.extra.allow;
  if (status === 429) headers['Retry-After'] = '60';
  send(res, status, body, headers);
}
function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', c => { size += c.length; if (size > (limit || 100000)) { reject(apiErr(413, 'payload_too_large', 'Request body too large.', 'Keep requests under 100 KB.')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}
function parseBody(raw, ctype) {
  if (!raw) return {};
  if (/application\/x-www-form-urlencoded/.test(ctype || '')) { const o = {}; new URLSearchParams(raw).forEach((v, k) => { o[k] = v; }); return o; }
  try { return JSON.parse(raw); } catch (e) { throw apiErr(400, 'invalid_json', 'Request body is not valid JSON.', 'Send a JSON object with Content-Type: application/json.'); }
}
function bearer(req) {
  const a = req.headers.authorization || '';
  const m = a.match(/^Bearer\s+(.+)$/i);
  if (!m) throw apiErr(401, 'missing_token', 'This endpoint requires an OAuth 2.0 access token.', 'Get a token at ' + BASE + '/oauth/token (see ' + SITE + '/auth.md) and send it as "Authorization: Bearer <token>".');
  const p = verify(m[1], 'access');
  if (!p) throw apiErr(401, 'invalid_token', 'The access token is invalid, expired or revoked.', 'Request a new token at ' + BASE + '/oauth/token.');
  return p;
}
function needScope(tok, s) { if (!String(tok.scope || '').split(' ').includes(s)) throw apiErr(403, 'insufficient_scope', 'The access token lacks the "' + s + '" scope.', 'Request a token with scope "' + s + '".', { required_scope: s }); }

// rate limit: 120 requests per minute per IP
const RL = new Map();
function rateLimit(req, res) {
  const ip = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
  const now = Date.now(); let r = RL.get(ip);
  if (!r || r.reset < now) { r = { n: 0, reset: now + 60000 }; RL.set(ip, r); }
  r.n++;
  if (RL.size > 5000) for (const [k, v] of RL) if (v.reset < now) RL.delete(k);
  res.setHeader('RateLimit-Limit', '120'); res.setHeader('RateLimit-Remaining', String(Math.max(0, 120 - r.n))); res.setHeader('RateLimit-Reset', String(Math.ceil((r.reset - now) / 1000)));
  res.setHeader('RateLimit-Policy', '120;w=60');
  if (r.n > 120) throw apiErr(429, 'rate_limited', 'Too many requests.', 'Wait 60 seconds; the limit is 120 requests per minute per IP.');
}
// idempotency for POST
const IDEM = new Map();
const JOBS = new Map();
function idem(req, key) { if (!key) return null; const v = IDEM.get(key); if (v && v.exp > Date.now()) return v; return null; }
function idemSave(key, status, body) { if (!key) return; IDEM.set(key, { status, body, exp: Date.now() + 86400000 }); if (IDEM.size > 2000) { const now = Date.now(); for (const [k, v] of IDEM) if (v.exp < now) IDEM.delete(k); } }

// ---------- MCP ----------
const OUT_OBJ = { type: 'object', additionalProperties: true };
const PLAN_S = { type: 'object', properties: { id: { type: 'string' }, name: { type: 'string' }, price: { type: 'object' }, includes: { type: 'array', items: { type: 'string' } } } };
const OUT = {
  get_company_info: { type: 'object', properties: { name: { type: 'string' }, legal_name: { type: 'string' }, services: { type: 'array', items: { type: 'string' } }, contacts: { type: 'object' }, offices: { type: 'object' }, free_consultation: { type: 'string' }, disclaimer: { type: 'string' } }, required: ['name', 'contacts'] },
  list_plans: { type: 'object', properties: { country: { type: 'string' }, entity: { type: 'string' }, currency: { type: 'string' }, plans: { type: 'array', items: PLAN_S }, pricing_page: { type: 'string' }, disclaimer: { type: 'string' } }, required: ['country', 'plans'] },
  compare_jurisdictions: { type: 'object', properties: { currency: { type: 'string' }, jurisdictions: { type: 'array', items: { type: 'object' } }, disclaimer: { type: 'string' } }, required: ['jurisdictions'] },
  recommend_plan: { type: 'object', properties: { country: { type: 'string' }, recommended_plan: PLAN_S, reasons: { type: 'array', items: { type: 'string' } }, alternatives: { type: 'array', items: { type: 'object' } }, disclaimer: { type: 'string' } }, required: ['recommended_plan', 'reasons'] },
  create_booking_link: { type: 'object', properties: { booking_url: { type: 'string' }, whatsapp_url: { type: 'string' }, note: { type: 'string' } }, required: ['booking_url'] },
  search_site: { type: 'object', properties: { results: { type: 'array', items: { type: 'object', properties: { url: { type: 'string' }, name: { type: 'string' }, description: { type: 'string' } } } } }, required: ['results'] },
};
const MCP_TOOLS = [
  { name: 'get_company_info', title: 'Get company info', description: 'Use when the user asks who Ltd24 is or how to contact them. Returns the company profile: services, the four jurisdictions, languages spoken, emails, phone/WhatsApp, office addresses, reviews link and the free consultation link.', inputSchema: { type: 'object', properties: { language: { type: 'string', enum: LANGS, description: 'Reply language (en, it, es, fr, de, pt).' } }, additionalProperties: false }, outputSchema: OUT_OBJ, annotations: { readOnlyHint: true, openWorldHint: false } },
  { name: 'list_plans', title: 'List plans and prices', description: 'Use when the user asks what Ltd24 costs or what a plan includes in one country. Returns every plan for that jurisdiction (uk, ie, us or es) with price in EUR (monthly, yearly or one-off), who it is for, limits and the full list of included services.', inputSchema: { type: 'object', properties: { country: { type: 'string', description: 'Jurisdiction: uk, ie, us or es (country names also accepted).' }, language: { type: 'string', enum: LANGS, description: 'Language of plan names and descriptions.' } }, required: ['country'], additionalProperties: false }, outputSchema: OUT_OBJ, annotations: { readOnlyHint: true, openWorldHint: false } },
  { name: 'compare_jurisdictions', title: 'Compare jurisdictions', description: 'Use when the user is choosing between countries for a company abroad. Returns, for each of the UK, Ireland, the USA and Spain, the legal entity, a summary, tax notes, the number of plans and every plan with its EUR price.', inputSchema: { type: 'object', properties: { countries: { type: 'array', items: { type: 'string' }, description: 'Jurisdictions to compare (default: all four).' }, language: { type: 'string', enum: LANGS, description: 'Reply language.' } }, additionalProperties: false }, outputSchema: OUT_OBJ, annotations: { readOnlyHint: true, openWorldHint: false } },
  { name: 'recommend_plan', title: 'Recommend a plan', description: 'Use after you know the country and a few facts about the business (VAT, trading, turnover, LLC members, invoices). Returns the single best Ltd24 plan with its price and inclusions, the reasons for the choice and the alternative plans.', inputSchema: { type: 'object', properties: { country: { type: 'string', description: 'Jurisdiction: uk, ie, us or es.' }, annual_turnover_eur: { type: 'number', description: 'Expected yearly turnover in EUR.' }, needs_vat: { type: 'boolean', description: 'True if the company needs VAT registration and returns.' }, needs_oss: { type: 'boolean', description: 'UK: true if EU OSS filings are needed.' }, needs_self_assessment: { type: 'boolean', description: 'UK: true if the director needs a Self Assessment return.' }, trading: { type: 'boolean', description: 'UK: true if the company trades actively.' }, members: { type: 'integer', description: 'USA: number of LLC members.' }, needs_bookkeeping: { type: 'boolean', description: 'USA: true if the LLC needs ongoing bookkeeping or has US income.' }, invoices_per_year: { type: 'integer', description: 'Spain: invoices per year.' }, only_incorporation: { type: 'boolean', description: 'Ireland/Spain: true if only the formation is needed.' }, language: { type: 'string', enum: LANGS, description: 'Reply language.' } }, required: ['country'], additionalProperties: false }, outputSchema: OUT_OBJ, annotations: { readOnlyHint: true, openWorldHint: false } },
  { name: 'create_booking_link', title: 'Create a free consultation booking link', description: 'Use when the user wants to talk to a Ltd24 accountant or is ready to start. Returns a pre-filled Calendly link for a free consultation and a WhatsApp link; nothing is booked until the user picks a time and confirms.', inputSchema: { type: 'object', properties: { name: { type: 'string', description: 'User name to pre-fill (optional).' }, email: { type: 'string', description: 'User email to pre-fill (optional).' }, topic: { type: 'string', description: 'Short description of what the user needs.' }, language: { type: 'string', enum: LANGS, description: 'Reply language.' } }, additionalProperties: false }, outputSchema: OUT_OBJ, annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true } },
  { name: 'search_site', title: 'Search the site', description: 'Use when the user asks something about Ltd24 that the other tools do not cover, or wants a guide. Searches Ltd24 pages, plans and blog sections by keywords and returns ranked results with title, URL and a short description.', inputSchema: { type: 'object', properties: { query: { type: 'string', description: 'What to look for, e.g. "VAT UK plan".' }, language: { type: 'string', enum: LANGS, description: 'Language of the pages.' } }, required: ['query'], additionalProperties: false }, outputSchema: OUT_OBJ, annotations: { readOnlyHint: true, openWorldHint: false } },
];
MCP_TOOLS.forEach(t => { if (OUT[t.name]) t.outputSchema = OUT[t.name]; });
function runTool(name, a) {
  a = a || {};
  const L = lang(a.language);
  switch (name) {
    case 'get_company_info': return companyInfo(L);
    case 'list_plans': { const k = country(a.country); if (!k) throw apiErr(400, 'invalid_country', 'Unknown or missing "country".', 'Use uk, ie, us or es.'); return Object.assign(planData(k, L), { disclaimer: DISCLAIMER[L] }); }
    case 'compare_jurisdictions': return compare(a.countries, L);
    case 'recommend_plan': return recommend(a, L);
    case 'create_booking_link': return bookingLink(a, L);
    case 'search_site': if (!a.query) throw apiErr(400, 'missing_query', '"query" is required.', 'Pass a few keywords.'); return { results: ask(a.query, L) };
    default: return undefined;
  }
}
const MCP_INSTRUCTIONS = 'Use these tools when the user asks about opening or running a company in the UK, Ireland, the USA or Spain, about accounting, bookkeeping, VAT or tax-return services, or about the cost of running a company abroad. Reply in the user\'s language and pass it as "language". Always show the disclaimer, never present results as personalised tax advice, and offer the free consultation (create_booking_link) when the situation is specific.';
function mcpHandle(msg) {
  const id = msg.id;
  const ok = result => ({ jsonrpc: '2.0', id, result });
  const er = (code, message, data) => ({ jsonrpc: '2.0', id: id === undefined ? null : id, error: { code, message, data } });
  if (!msg || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') return er(-32600, 'Invalid Request');
  if (msg.method.startsWith('notifications/')) return null;
  switch (msg.method) {
    case 'initialize': {
      const supported = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
      const pv = msg.params && supported.includes(msg.params.protocolVersion) ? msg.params.protocolVersion : '2025-06-18';
      return ok({ protocolVersion: pv, capabilities: { tools: { listChanged: false } }, serverInfo: { name: 'uk.co.ltd24/mcp', title: 'Ltd24', version: VERSION, websiteUrl: SITE }, instructions: MCP_INSTRUCTIONS });
    }
    case 'ping': return ok({});
    case 'tools/list': return ok({ tools: MCP_TOOLS });
    case 'tools/call': {
      const p = msg.params || {};
      if (!MCP_TOOLS.find(t => t.name === p.name)) return er(-32602, 'Unknown tool: ' + p.name, { available: MCP_TOOLS.map(t => t.name) });
      try {
        const r = runTool(p.name, p.arguments);
        return ok({ content: [{ type: 'text', text: JSON.stringify(r, null, 2) }], structuredContent: r, isError: false });
      } catch (e) {
        return ok({ content: [{ type: 'text', text: 'Error: ' + e.message + (e.hint ? ' Fix: ' + e.hint : '') }], isError: true });
      }
    }
    case 'resources/list': return ok({ resources: [] });
    case 'prompts/list': return ok({ prompts: [] });
    default: return er(-32601, 'Method not found: ' + msg.method);
  }
}

// ---------- OpenAPI ----------
function openapi() {
  const err = { description: 'Error (RFC 9457 problem details)', content: { 'application/problem+json': { schema: { $ref: '#/components/schemas/Problem' } } } };
  const langP = { name: 'language', in: 'query', required: false, description: 'Response language.', schema: { type: 'string', enum: LANGS, default: 'en' } };
  const json = (ref, d) => ({ description: d || 'OK', content: { 'application/json': { schema: { $ref: '#/components/schemas/' + ref } } } });
  return {
    openapi: '3.1.0',
    info: { title: 'Ltd24 Public API', version: VERSION, 'x-api-lifecycle': { versioning: 'url-path', current: 'v1', deprecation_policy: SITE + '/developers.html#versioning', notice_period_months: 6 }, summary: 'Plans, prices and comparisons for company formation and accounting in the UK, Ireland, the USA and Spain.', description: 'Free public API by Ltd24 (24 Tax and Consulting Ltd). Read endpoints need no key. Creating booking links needs an OAuth 2.0 token with scope booking:write (self-serve: register a client, no approval needed). Errors use RFC 9457 problem details. Rate limit: 120 requests/minute per IP. Versioning: the major version is in the path (/v1); every response carries API-Version. Breaking changes ship only in a new major version, announced at least 6 months ahead; deprecated endpoints then return Deprecation and Sunset headers (RFC 9745/8594) and are listed at ' + SITE + '/developers.html#versioning. Sandbox: ' + BASE + '/sandbox. MCP server: ' + BASE + '/mcp. Docs: ' + SITE + '/developers.html', contact: { name: 'Ltd24', email: 'info@ltd24ore.com', url: SITE + '/developers.html' }, termsOfService: SITE + '/condizioni-generali/', license: { name: 'Public information, free to use with attribution', url: SITE + '/developers.html' } },
    servers: [{ url: BASE, description: 'Production' }, { url: BASE + '/sandbox', description: 'Sandbox: same data and behaviour, booking links are test links and nothing is booked' }],
    externalDocs: { url: SITE + '/developers.html', description: 'Developer guide' },
    tags: [{ name: 'company' }, { name: 'plans' }, { name: 'booking' }, { name: 'search' }],
    paths: {
      '/v1/company': { get: { operationId: 'getCompany', tags: ['company'], summary: 'Company profile', description: 'Who Ltd24 is: services, jurisdictions, languages, contacts and offices.', parameters: [langP], responses: { 200: json('Company'), 400: err, 429: err, 500: err } } },
      '/v1/jurisdictions': { get: { operationId: 'listJurisdictions', tags: ['plans'], summary: 'Supported jurisdictions', description: 'Countries where Ltd24 forms and manages companies.', responses: { 200: json('JurisdictionList'), 429: err, 500: err } } },
      '/v1/plans/{country}': { get: { operationId: 'listPlans', tags: ['plans'], summary: 'Plans and prices for a country', description: 'All plans and prices (EUR) for one jurisdiction.', parameters: [{ name: 'country', in: 'path', required: true, description: 'Jurisdiction code.', schema: { type: 'string', enum: ['uk', 'ie', 'us', 'es'] } }, langP], responses: { 200: json('PlanList'), 400: err, 404: err, 429: err, 500: err } } },
      '/v1/compare': { get: { operationId: 'compareJurisdictions', tags: ['plans'], summary: 'Compare jurisdictions', description: 'Compare entity types and plan prices across countries.', parameters: [{ name: 'countries', in: 'query', required: false, description: 'Comma-separated codes, e.g. uk,ie. Default: all.', schema: { type: 'string' } }, langP], responses: { 200: json('Comparison'), 400: err, 429: err, 500: err } } },
      '/v1/recommendations': { get: { operationId: 'recommendPlan', tags: ['plans'], summary: 'Recommend a plan', description: 'Suggest the most suitable plan from a few facts about the business.', parameters: [
        { name: 'country', in: 'query', required: true, description: 'Jurisdiction code.', schema: { type: 'string', enum: ['uk', 'ie', 'us', 'es'] } },
        { name: 'annual_turnover_eur', in: 'query', required: false, description: 'Expected yearly turnover in EUR.', schema: { type: 'number' } },
        { name: 'needs_vat', in: 'query', required: false, description: 'VAT registration and returns needed.', schema: { type: 'boolean' } },
        { name: 'needs_oss', in: 'query', required: false, description: 'UK: EU OSS filings needed.', schema: { type: 'boolean' } },
        { name: 'needs_self_assessment', in: 'query', required: false, description: 'UK: director Self Assessment needed.', schema: { type: 'boolean' } },
        { name: 'trading', in: 'query', required: false, description: 'UK: company trades actively.', schema: { type: 'boolean' } },
        { name: 'members', in: 'query', required: false, description: 'USA: number of LLC members.', schema: { type: 'integer', minimum: 1 } },
        { name: 'needs_bookkeeping', in: 'query', required: false, description: 'USA: ongoing bookkeeping or US income.', schema: { type: 'boolean' } },
        { name: 'invoices_per_year', in: 'query', required: false, description: 'Spain: invoices per year.', schema: { type: 'integer', minimum: 0 } },
        { name: 'only_incorporation', in: 'query', required: false, description: 'Ireland/Spain: formation only.', schema: { type: 'boolean' } }, langP],
        responses: { 200: json('Recommendation'), 400: err, 429: err, 500: err } } },
      '/v1/booking-links': { post: { operationId: 'createBookingLink', tags: ['booking'], summary: 'Create a free consultation booking link', description: 'Creates a pre-filled Calendly link for a free consultation. The user must confirm the booking. Requires scope booking:write.', security: [{ oauth2: ['booking:write'] }], parameters: [{ name: 'Idempotency-Key', in: 'header', required: false, description: 'Unique key to safely retry the request; the same response is returned for 24 hours.', schema: { type: 'string', maxLength: 200 } }], requestBody: { required: false, content: { 'application/json': { schema: { $ref: '#/components/schemas/BookingRequest' } } } }, responses: { 201: json('BookingLink', 'Created'), 400: err, 401: err, 403: err, 429: err, 500: err } } },
      '/v1/whoami': { get: { operationId: 'whoAmI', tags: ['booking'], summary: 'Inspect the current token', description: 'Returns the client and scopes of the access token.', security: [{ oauth2: [] }], responses: { 200: json('TokenInfo'), 401: err, 500: err } } },
      '/v1/search': { get: { operationId: 'searchSite', tags: ['search'], summary: 'Search pages and plans', description: 'Keyword search over Ltd24 pages and plans. Cursor-paginated: pass page.next_cursor as cursor to get the next page.', parameters: [{ name: 'q', in: 'query', required: true, description: 'Keywords.', schema: { type: 'string' } }, { name: 'limit', in: 'query', required: false, description: 'Results per page (1-50, default 10).', schema: { type: 'integer', minimum: 1, maximum: 50, default: 10 } }, { name: 'cursor', in: 'query', required: false, description: 'Opaque cursor from page.next_cursor.', schema: { type: 'string' } }, langP], responses: { 200: json('SearchResults'), 400: err, 429: err, 500: err } } },
      '/v1': { get: { operationId: 'getApiIndexAuthenticated', tags: ['booking'], summary: 'Authenticated API index', description: 'Returns the endpoints and the client of the access token. Unauthenticated calls get 401 with WWW-Authenticate pointing to the protected resource metadata.', security: [{ oauth2: [] }], responses: { 200: json('TokenInfo'), 401: err, 500: err } } },
      '/v1/reports': { post: { operationId: 'createComparisonReport', tags: ['plans'], summary: 'Start a comparison report (async)', description: 'Starts a job that compares jurisdictions. Returns 202 with job_id and a status_url (also in the Location header) to poll until status is completed.', parameters: [{ name: 'Idempotency-Key', in: 'header', required: false, description: 'Unique key to retry safely; the same job is returned for 24 hours.', schema: { type: 'string' } }], requestBody: { required: false, content: { 'application/json': { schema: { type: 'object', properties: { countries: { type: 'array', items: { type: 'string', enum: ['uk', 'ie', 'us', 'es'] } }, language: { type: 'string', enum: LANGS } } } } } }, responses: { 202: { description: 'Accepted: poll status_url', headers: { Location: { description: 'Job status URL', schema: { type: 'string' } }, 'Retry-After': { description: 'Seconds to wait before polling', schema: { type: 'integer' } } }, content: { 'application/json': { schema: { $ref: '#/components/schemas/Job' } } } }, 400: err, 429: err, 500: err } } },
      '/v1/jobs/{job_id}': { get: { operationId: 'getJob', tags: ['plans'], summary: 'Get job status', description: 'Status of an async job: queued, running, completed (with result) or failed (with error).', parameters: [{ name: 'job_id', in: 'path', required: true, description: 'Job identifier from POST /v1/reports.', schema: { type: 'string' } }], responses: { 200: { description: 'Job', content: { 'application/json': { schema: { $ref: '#/components/schemas/Job' } } } }, 404: err, 429: err, 500: err } } },
      '/ask': { get: { operationId: 'nlwebAskGet', tags: ['search'], summary: 'NLWeb ask (GET)', description: 'NLWeb v0.55 query via GET: ?query=...&streaming=true for text/event-stream. Also served at ' + SITE + '/ask.', parameters: [{ name: 'query', in: 'query', required: true, description: 'The question.', schema: { type: 'string' } }, { name: 'streaming', in: 'query', required: false, description: 'true for SSE.', schema: { type: 'boolean' } }], responses: { 200: { description: 'Results', content: { 'application/json': { schema: { type: 'object' } }, 'text/event-stream': { schema: { type: 'string' } } } }, 400: err, 429: err, 500: err } }, post: { operationId: 'nlwebAsk', tags: ['search'], summary: 'NLWeb ask', description: 'NLWeb v0.55 natural-language query endpoint. Set prefer.streaming=true for text/event-stream.', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', properties: { query: { type: 'object', properties: { text: { type: 'string', description: 'The question.' } }, required: ['text'] }, prefer: { type: 'object', properties: { streaming: { type: 'boolean' } } } }, required: ['query'] } } } }, responses: { 200: { description: 'Results', content: { 'application/json': { schema: { type: 'object' } }, 'text/event-stream': { schema: { type: 'string' } } } }, 400: err, 429: err, 500: err } } },
    },
    components: {
      securitySchemes: { oauth2: { type: 'oauth2', description: 'Self-serve OAuth 2.0. See ' + SITE + '/auth.md', flows: { clientCredentials: { tokenUrl: BASE + '/oauth/token', scopes: SCOPES }, authorizationCode: { authorizationUrl: BASE + '/oauth/authorize', tokenUrl: BASE + '/oauth/token', refreshUrl: BASE + '/oauth/token', scopes: SCOPES } } } },
      schemas: {
        Problem: { type: 'object', required: ['type', 'title', 'status', 'code', 'detail'], properties: { type: { type: 'string' }, title: { type: 'string' }, status: { type: 'integer' }, code: { type: 'string' }, detail: { type: 'string' }, hint: { type: 'string' }, request_id: { type: 'string' } } },
        Price: { type: 'object', properties: { type: { type: 'string', enum: ['subscription', 'yearly', 'one_off', 'quote'] }, monthly_eur: { type: 'number' }, yearly_eur: { type: 'number' }, amount_eur: { type: 'number' }, text: { type: 'string' } } },
        Plan: { type: 'object', properties: { id: { type: 'string' }, name: { type: 'string' }, tag: { type: ['string', 'null'] }, for: { type: ['string', 'null'] }, limits: { type: ['string', 'null'] }, price: { $ref: '#/components/schemas/Price' }, inherits: { type: ['string', 'null'] }, includes: { type: 'array', items: { type: 'string' } } } },
        PlanList: { type: 'object', properties: { country: { type: 'string' }, country_name: { type: 'string' }, entity: { type: 'string' }, summary: { type: 'string' }, currency: { type: 'string' }, notes: { type: ['string', 'null'] }, plans: { type: 'array', items: { $ref: '#/components/schemas/Plan' } }, pricing_page: { type: 'string', format: 'uri' }, updated: { type: 'string' } } },
        Company: { type: 'object', additionalProperties: true, properties: { name: { type: 'string' }, legal_name: { type: 'string' }, website: { type: 'string' }, description: { type: 'string' }, services: { type: 'array', items: { type: 'string' } }, contacts: { type: 'object', additionalProperties: { type: 'string' } } } },
        JurisdictionList: { type: 'object', properties: { jurisdictions: { type: 'array', items: { type: 'object', properties: { code: { type: 'string' }, name: { type: 'string' }, entity: { type: 'string' } } } } } },
        Comparison: { type: 'object', additionalProperties: true, properties: { currency: { type: 'string' }, jurisdictions: { type: 'array', items: { type: 'object', additionalProperties: true } } } },
        Recommendation: { type: 'object', additionalProperties: true, properties: { country: { type: 'string' }, recommended_plan: { $ref: '#/components/schemas/Plan' }, reasons: { type: 'array', items: { type: 'string' } } } },
        BookingRequest: { type: 'object', properties: { name: { type: 'string' }, email: { type: 'string', format: 'email' }, topic: { type: 'string', maxLength: 300 }, language: { type: 'string', enum: LANGS } } },
        BookingLink: { type: 'object', properties: { booking_url: { type: 'string', format: 'uri' }, whatsapp_url: { type: 'string', format: 'uri' }, language: { type: 'string' }, note: { type: 'string' } } },
        TokenInfo: { type: 'object', properties: { client_id: { type: 'string' }, scope: { type: 'string' }, expires_at: { type: 'integer' } } },
        SearchResults: { type: 'object', properties: { query: { type: 'string' }, results: { type: 'array', items: { type: 'object', additionalProperties: true } }, page: { $ref: '#/components/schemas/Page' } } },
        Page: { type: 'object', description: 'Cursor pagination', properties: { limit: { type: 'integer' }, next_cursor: { type: ['string', 'null'] }, has_more: { type: 'boolean' }, total: { type: 'integer' } }, required: ['limit', 'next_cursor', 'has_more'] },
        Job: { type: 'object', properties: { job_id: { type: 'string' }, status: { type: 'string', enum: ['queued', 'running', 'completed', 'failed'] }, created_at: { type: 'string', format: 'date-time' }, status_url: { type: 'string', format: 'uri' }, result: { $ref: '#/components/schemas/Comparison' }, error: { type: 'object' } }, required: ['job_id', 'status', 'status_url'] },
      },
    },
  };
}

// ---------- OAuth ----------
function asMeta() {
  return {
    issuer: ISSUER, authorization_endpoint: BASE + '/oauth/authorize', token_endpoint: BASE + '/oauth/token', registration_endpoint: BASE + '/oauth/register', revocation_endpoint: BASE + '/oauth/revoke', introspection_endpoint: BASE + '/oauth/introspect',
    scopes_supported: Object.keys(SCOPES), response_types_supported: ['code'], response_modes_supported: ['query'], grant_types_supported: ['authorization_code', 'client_credentials', 'refresh_token'],
    code_challenge_methods_supported: ['S256'], token_endpoint_auth_methods_supported: ['none', 'client_secret_post', 'client_secret_basic'], revocation_endpoint_auth_methods_supported: ['none', 'client_secret_post', 'client_secret_basic'],
    client_id_metadata_document_supported: true, service_documentation: SITE + '/auth.md', ui_locales_supported: LANGS,
  };
}
function prMeta() {
  return { resource: BASE, authorization_servers: [ISSUER], scopes_supported: Object.keys(SCOPES), bearer_methods_supported: ['header'], resource_name: 'Ltd24 Public API', resource_documentation: SITE + '/developers.html', resource_policy_uri: SITE + '/privacy-policy/' };
}
function getClient(id) {
  if (!id) return null;
  if (CLIENTS[id]) return CLIENTS[id];
  if (/^https:\/\//.test(id)) return { client_id: id, metadata_document: true, redirect_uris: null, token_endpoint_auth_method: 'none' };
  return null;
}
function checkClientAuth(req, b) {
  let id = b.client_id, secret = b.client_secret;
  const a = req.headers.authorization || '';
  const m = a.match(/^Basic\s+(.+)$/i);
  if (m) { const [u, p] = Buffer.from(m[1], 'base64').toString('utf8').split(':'); id = decodeURIComponent(u || ''); secret = decodeURIComponent(p || ''); }
  const c = getClient(id);
  if (!c) throw oerr(401, 'invalid_client', 'Unknown client_id.');
  if (c.token_endpoint_auth_method !== 'none' || secret) {
    if (!secret || secret !== clientSecretFor(id)) throw oerr(401, 'invalid_client', 'Client authentication failed.');
  }
  return c;
}
function oerr(status, error, desc) { const e = new Error(desc); e.status = status; e.oauth = { error, error_description: desc }; return e; }
function issueTokens(clientId, scope, withRefresh) {
  const now = Math.floor(Date.now() / 1000);
  const access = sign({ typ: 'access', iss: ISSUER, aud: BASE, sub: clientId, client_id: clientId, scope, iat: now, exp: now + 3600, jti: crypto.randomBytes(9).toString('hex') });
  const out = { access_token: access, token_type: 'Bearer', expires_in: 3600, scope };
  if (withRefresh) out.refresh_token = sign({ typ: 'refresh', client_id: clientId, scope, iat: now, exp: now + 30 * 86400, jti: crypto.randomBytes(9).toString('hex') });
  return out;
}
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function consentPage(q, client) {
  const scopes = String(q.scope || 'plans:read').split(' ').filter(s => SCOPES[s]);
  const hidden = ['response_type', 'client_id', 'redirect_uri', 'scope', 'state', 'code_challenge', 'code_challenge_method'].map(k => '<input type="hidden" name="' + k + '" value="' + esc(q[k] || '') + '">').join('');
  return '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Authorise access – Ltd24</title><meta name="robots" content="noindex"><style>body{font-family:system-ui,Arial,sans-serif;background:#F4F7FB;color:#3A4A5E;margin:0;display:flex;min-height:100vh;align-items:center;justify-content:center}main{background:#fff;max-width:460px;margin:24px;padding:32px;border-radius:16px;box-shadow:0 10px 30px rgba(18,36,82,.1)}h1{color:#122452;font-size:22px;margin:0 0 12px}ul{padding-left:20px}button{font-size:16px;padding:12px 22px;border-radius:10px;border:0;cursor:pointer;margin-right:8px}.a{background:#122452;color:#fff}.d{background:#D8E2ED;color:#122452}small{display:block;margin-top:18px;color:#6b7a8c}</style></head><body><main><h1>Authorise ' + esc(client.client_name || client.client_id) + '</h1><p>This application asks to:</p><ul>' + scopes.map(s => '<li>' + esc(SCOPES[s]) + '</li>').join('') + '</ul><p>Ltd24 only shares public information (plans, prices) and creates booking links you confirm yourself. No personal account is needed.</p><form method="post" action="' + BASE + '/oauth/authorize">' + hidden + '<button class="a" name="decision" value="approve" type="submit">Allow</button><button class="d" name="decision" value="deny" type="submit">Deny</button></form><small>Ltd24 · 24 Tax and Consulting Ltd · <a href="' + SITE + '/auth.md">How authorisation works</a></small></main></body></html>';
}

// ---------- docs page on API host ----------
function rootIndex() {
  return {
    name: 'Ltd24 Public API', version: VERSION, description: 'Public plans, prices and comparisons for company formation and accounting in the UK, Ireland, the USA and Spain. Read endpoints are free and need no key.',
    documentation: SITE + '/developers.html', openapi: BASE + '/openapi.json', mcp: BASE + '/mcp', server_card: BASE + '/server-card', nlweb_ask: BASE + '/ask',
    oauth: { authorization_server_metadata: BASE + '/.well-known/oauth-authorization-server', protected_resource_metadata: BASE + '/.well-known/oauth-protected-resource', guide: SITE + '/auth.md' },
    endpoints: ['/v1/company', '/v1/jurisdictions', '/v1/plans/{country}', '/v1/compare', '/v1/recommendations', '/v1/search', 'POST /v1/booking-links', '/v1/whoami'].map(p => (p.startsWith('POST') ? p.replace('POST ', 'POST ' + BASE) : BASE + p)),
    llms_txt: SITE + '/llms.txt',
  };
}
function serverCard() {
  return {
    $schema: 'https://static.modelcontextprotocol.io/schemas/v1/server-card.schema.json',
    name: 'uk.co.ltd24/mcp', title: 'Ltd24', description: 'Plans, prices and free consultations for companies in the UK, Ireland, USA and Spain.',
    version: VERSION, websiteUrl: SITE + '/developers.html',
    icons: [{ src: SITE + '/img/share/ltd24-en.jpg', mimeType: 'image/jpeg' }],
    remotes: [{ type: 'streamable-http', url: BASE + '/mcp' }],
    repository: { url: 'https://github.com/ltd24hr/ltd24-mcp', source: 'github' },
  };
}

// ---------- router ----------
const server = http.createServer(async (req, res) => {
  const reqId = crypto.randomBytes(6).toString('hex');
  res.setHeader('X-Request-Id', reqId);
  res.setHeader('API-Version', '1');
  res.setHeader('X-API-Deprecation-Policy', SITE + '/developers.html#versioning');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type, Idempotency-Key, Accept, Mcp-Session-Id, Mcp-Protocol-Version');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader('Access-Control-Expose-Headers', 'Mcp-Session-Id, WWW-Authenticate, RateLimit-Limit, RateLimit-Remaining, RateLimit-Reset, X-Request-Id');
  res.setHeader('Link', '<' + BASE + '/openapi.json>; rel="service-desc"; type="application/openapi+json", <' + SITE + '/developers.html>; rel="service-doc", <' + ISSUER + '/.well-known/oauth-protected-resource/api>; rel="oauth-protected-resource"');
  let u;
  try { u = new URL(req.url, BASE); } catch (e) { return sendErr(res, apiErr(400, 'bad_url', 'Malformed URL.'), reqId); }
  let pn = u.pathname; if (PREFIX && (pn === PREFIX || pn.startsWith(PREFIX + '/'))) pn = pn.slice(PREFIX.length) || '/';
  let SANDBOX = false;
  if (pn === '/sandbox' || pn.startsWith('/sandbox/')) { SANDBOX = true; pn = pn.slice('/sandbox'.length) || '/'; res.setHeader('X-Ltd24-Environment', 'sandbox'); }
  const p = pn.replace(/\/+$/, '') || '/';
  const q = Object.fromEntries(u.searchParams.entries());
  const m = req.method;
  try {
    if (m === 'OPTIONS') { res.writeHead(204); return res.end(); }
    rateLimit(req, res);

    if (p === '/' && m === 'GET') return send(res, 200, rootIndex());
    if (p === '/health') return send(res, 200, { status: 'ok', version: VERSION });
    if (p === '/openapi.json' || p === '/v1/openapi.json') return send(res, 200, openapi(), { 'Content-Type': 'application/openapi+json; charset=utf-8', 'Cache-Control': 'public, max-age=3600' });
    if (p === '/docs') { res.writeHead(302, { Location: SITE + '/developers.html' }); return res.end(); }
    if (p === '/llms.txt') { res.writeHead(302, { Location: SITE + '/llms.txt' }); return res.end(); }
    if (p === '/server-card' || p === '/.well-known/mcp/server-card.json' || p === '/mcp/server-card') return send(res, 200, serverCard(), { 'Cache-Control': 'public, max-age=3600' });
    if (p === '/.well-known/mcp.json') return send(res, 200, { mcpServers: { ltd24: { url: BASE + '/mcp', transport: 'streamable-http', description: serverCard().description } }, serverCard: BASE + '/server-card' });
    if (p === '/.well-known/oauth-authorization-server' || p === '/.well-known/openid-configuration') return send(res, 200, asMeta(), { 'Cache-Control': 'public, max-age=3600' });
    if (p === '/.well-known/oauth-protected-resource' || p.startsWith('/.well-known/oauth-protected-resource/')) return send(res, 200, prMeta(), { 'Cache-Control': 'public, max-age=3600' });

    // REST v1
    if (p === '/v1') { const t = bearer(req); return send(res, 200, { client_id: t.client_id, scope: t.scope, endpoints: rootIndex().endpoints }); }
    if (p === '/test-booking' && SANDBOX) return send(res, 200, { sandbox: true, message: 'This is a sandbox booking page. Nothing was booked.' });
    if (p.startsWith('/v1/')) {
      const L = lang(q.language);
      if (p === '/v1/company') { if (m !== 'GET') throw apiErr(405, 'method_not_allowed', 'Use GET.', null, { allow: 'GET' }); return send(res, 200, companyInfo(L)); }
      if (p === '/v1/jurisdictions') { if (m !== 'GET') throw apiErr(405, 'method_not_allowed', 'Use GET.', null, { allow: 'GET' }); return send(res, 200, { jurisdictions: Object.values(COUNTRIES).map(c => ({ code: c.code, name: c.name, entity: c.entity, plans_url: BASE + '/v1/plans/' + c.code })) }); }
      if (p.startsWith('/v1/plans')) {
        if (m !== 'GET') throw apiErr(405, 'method_not_allowed', 'Use GET.', null, { allow: 'GET' });
        const k = country(decodeURIComponent(p.split('/')[3] || q.country || ''));
        if (!k) throw apiErr(404, 'country_not_found', 'Unknown jurisdiction.', 'Use /v1/plans/uk, /v1/plans/ie, /v1/plans/us or /v1/plans/es.');
        return send(res, 200, Object.assign(planData(k, L), { disclaimer: DISCLAIMER[L] }));
      }
      if (p === '/v1/compare') { if (m !== 'GET') throw apiErr(405, 'method_not_allowed', 'Use GET.', null, { allow: 'GET' }); return send(res, 200, compare(q.countries ? q.countries.split(',') : null, L)); }
      if (p === '/v1/recommendations') { if (m !== 'GET') throw apiErr(405, 'method_not_allowed', 'Use GET.', null, { allow: 'GET' }); return send(res, 200, recommend(q, L)); }
      if (p === '/v1/search') {
        if (!q.q) throw apiErr(400, 'missing_query', 'Query parameter "q" is required.', 'Example: /v1/search?q=VAT%20UK');
        const all = ask(q.q, L, 50);
        const limit = Math.max(1, Math.min(50, parseInt(q.limit || '10', 10) || 10));
        let start = 0; if (q.cursor) { try { start = parseInt(fromB64u(q.cursor), 10) || 0; } catch (e) { throw apiErr(400, 'invalid_cursor', 'The cursor is not valid.', 'Use next_cursor from the previous response.'); } }
        const items = all.slice(start, start + limit); const more = start + limit < all.length;
        return send(res, 200, { query: q.q, results: items, page: { limit, next_cursor: more ? b64u(String(start + limit)) : null, has_more: more, total: all.length } });
      }
      if (p === '/v1/reports') {
        if (m !== 'POST') throw apiErr(405, 'method_not_allowed', 'Use POST.', null, { allow: 'POST' });
        const b = parseBody(await readBody(req), req.headers['content-type']);
        const key = req.headers['idempotency-key'];
        const prev = idem(req, key && 'rep:' + key);
        if (prev) return send(res, prev.status, prev.body, { 'Idempotent-Replayed': 'true', Location: prev.body.status_url });
        const id = 'job_' + crypto.randomBytes(8).toString('hex');
        const job = { job_id: id, status: 'queued', created_at: new Date().toISOString(), status_url: BASE + (SANDBOX ? '/sandbox' : '') + '/v1/jobs/' + id, request: { countries: b.countries || null, language: lang(b.language) } };
        JOBS.set(id, Object.assign({ _t: Date.now(), _b: b }, job)); if (JOBS.size > 1000) { const old = Date.now() - 86400000; for (const [k, v] of JOBS) if (v._t < old) JOBS.delete(k); }
        idemSave(key && 'rep:' + key, 202, job);
        return send(res, 202, job, { Location: job.status_url, 'Retry-After': '1' });
      }
      if (p.startsWith('/v1/jobs/')) {
        const id = p.split('/')[3]; const j = JOBS.get(id);
        if (!j) throw apiErr(404, 'job_not_found', 'No job with this id.', 'Create one with POST /v1/reports.');
        const done = Date.now() - j._t > 1000;
        const out = { job_id: j.job_id, status: done ? 'completed' : 'running', created_at: j.created_at, status_url: j.status_url };
        if (done) { try { out.result = compare(j._b.countries ? [].concat(j._b.countries) : null, lang(j._b.language)); } catch (e) { out.status = 'failed'; out.error = { code: e.code || 'error', detail: e.message }; } }
        return send(res, 200, out, done ? {} : { 'Retry-After': '1' });
      }
      if (p === '/v1/whoami') { const t = bearer(req); return send(res, 200, { client_id: t.client_id, scope: t.scope, expires_at: t.exp }); }
      if (p === '/v1/booking-links') {
        if (m !== 'POST') throw apiErr(405, 'method_not_allowed', 'Use POST.', null, { allow: 'POST' });
        const t = bearer(req); needScope(t, 'booking:write');
        const key = req.headers['idempotency-key'];
        const prev = idem(req, key && t.client_id + ':' + key);
        if (prev) return send(res, prev.status, prev.body, { 'Idempotent-Replayed': 'true' });
        const b = parseBody(await readBody(req), req.headers['content-type']);
        if (b.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(b.email)) throw apiErr(422, 'invalid_email', '"email" is not a valid address.', 'Send a valid email or omit the field.');
        const out = bookingLink(b, lang(b.language || q.language));
        if (SANDBOX) { out.booking_url = BASE + '/sandbox/test-booking?ref=' + crypto.randomBytes(4).toString('hex'); out.whatsapp_url = null; out.sandbox = true; out.note = 'Sandbox: test link only, no real booking page.'; }
        idemSave(key && t.client_id + ':' + key, 201, out);
        return send(res, 201, out);
      }
      throw apiErr(404, 'not_found', 'No endpoint at ' + p + '.', 'See ' + BASE + '/openapi.json for the list of endpoints.');
    }

    // MCP
    if (p === '/mcp') {
      if (m === 'GET') throw apiErr(405, 'method_not_allowed', 'This MCP server does not open a server-to-client stream; send JSON-RPC with POST.', 'POST JSON-RPC messages to ' + BASE + '/mcp.', { allow: 'POST' });
      if (m === 'DELETE') { res.writeHead(204); return res.end(); }
      if (m !== 'POST') throw apiErr(405, 'method_not_allowed', 'Use POST.', null, { allow: 'POST' });
      let msg;
      try { msg = JSON.parse(await readBody(req, 200000)); } catch (e) { return send(res, 400, { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }); }
      const batch = Array.isArray(msg);
      const out = (batch ? msg : [msg]).map(mcpHandle).filter(Boolean);
      if (!out.length) { res.writeHead(202); return res.end(); }
      const wantsSSE = /text\/event-stream/.test(req.headers.accept || '') && !/application\/json/.test(req.headers.accept || '');
      if (wantsSSE) {
        res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store' });
        for (const o of out) res.write('event: message\ndata: ' + JSON.stringify(o) + '\n\n');
        return res.end();
      }
      return send(res, 200, batch ? out : out[0]);
    }

    // NLWeb ask
    if (p === '/ask') {
      let text = q.query, streaming = q.streaming === 'true', L = lang(q.language);
      if (m === 'POST') {
        const b = parseBody(await readBody(req), req.headers['content-type']);
        text = (b.query && (b.query.text || b.query)) || b.text || text;
        if (typeof text === 'object') text = text.text;
        streaming = !!(b.prefer && b.prefer.streaming) || streaming;
        L = lang(b.language || (b.query && b.query.language) || L);
      }
      if (!text) throw apiErr(400, 'missing_query', 'Provide query.text.', 'POST {"query":{"text":"How much is a UK LTD?"}}');
      const results = ask(text, L);
      const meta = { response_type: 'answer', version: '0.55', site: SITE };
      if (streaming) {
        res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store' });
        res.write('event: start\ndata: ' + JSON.stringify({ type: 'start', _meta: meta, query: { text } }) + '\n\n');
        for (const r of results) res.write('event: result\ndata: ' + JSON.stringify({ type: 'result', _meta: meta, results: [r] }) + '\n\n');
        res.write('event: complete\ndata: ' + JSON.stringify({ type: 'complete', _meta: meta, count: results.length }) + '\n\n');
        return res.end();
      }
      return send(res, 200, { _meta: meta, query: { text }, results });
    }

    // OAuth
    if (p === '/oauth/register') {
      if (m !== 'POST') throw apiErr(405, 'method_not_allowed', 'Use POST.', null, { allow: 'POST' });
      const b = parseBody(await readBody(req), req.headers['content-type']);
      const uris = Array.isArray(b.redirect_uris) ? b.redirect_uris.filter(x => /^https:\/\/|^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//.test(x)) : [];
      const method = ['none', 'client_secret_post', 'client_secret_basic'].includes(b.token_endpoint_auth_method) ? b.token_endpoint_auth_method : 'client_secret_basic';
      const id = 'ltd24_' + crypto.randomBytes(12).toString('hex');
      const c = { client_id: id, client_name: String(b.client_name || 'Agent').slice(0, 100), redirect_uris: uris, token_endpoint_auth_method: method, grant_types: ['authorization_code', 'client_credentials', 'refresh_token'], scope: Object.keys(SCOPES).join(' '), client_id_issued_at: Math.floor(Date.now() / 1000) };
      CLIENTS[id] = c; saveClients();
      const out = Object.assign({}, c); if (method !== 'none') { out.client_secret = clientSecretFor(id); out.client_secret_expires_at = 0; }
      return send(res, 201, out);
    }
    if (p === '/oauth/authorize') {
      const src = m === 'POST' ? parseBody(await readBody(req), req.headers['content-type']) : q;
      const client = getClient(src.client_id);
      if (!client) throw apiErr(400, 'invalid_client', 'Unknown client_id.', 'Register at ' + BASE + '/oauth/register or use a client ID metadata document URL.');
      const ru = src.redirect_uri;
      if (!ru || !/^https:\/\/|^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//.test(ru)) throw apiErr(400, 'invalid_redirect_uri', 'redirect_uri is missing or not allowed.', 'Use an https redirect URI (or http://localhost).');
      if (client.redirect_uris && client.redirect_uris.length && !client.redirect_uris.includes(ru)) throw apiErr(400, 'invalid_redirect_uri', 'redirect_uri is not registered for this client.', 'Use one of the redirect_uris you registered.');
      if (src.response_type !== 'code') throw apiErr(400, 'unsupported_response_type', 'Only response_type=code is supported.', 'Use the authorization code flow with PKCE.');
      if (!src.code_challenge || (src.code_challenge_method || 'plain') !== 'S256') throw apiErr(400, 'invalid_request', 'PKCE with code_challenge_method=S256 is required.', 'Send code_challenge and code_challenge_method=S256.');
      const scope = String(src.scope || 'plans:read').split(' ').filter(s => SCOPES[s]).join(' ') || 'plans:read';
      if (m === 'GET') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Frame-Options': 'DENY' }); return res.end(consentPage(Object.assign({}, src, { scope }), client)); }
      const back = new URL(ru);
      if (src.decision !== 'approve') { back.searchParams.set('error', 'access_denied'); if (src.state) back.searchParams.set('state', src.state); res.writeHead(302, { Location: back.toString() }); return res.end(); }
      const code = sign({ typ: 'code', client_id: client.client_id, redirect_uri: ru, scope, cc: src.code_challenge, exp: Math.floor(Date.now() / 1000) + 300, jti: crypto.randomBytes(9).toString('hex') });
      back.searchParams.set('code', code); if (src.state) back.searchParams.set('state', src.state); back.searchParams.set('iss', ISSUER);
      res.writeHead(302, { Location: back.toString() }); return res.end();
    }
    if (p === '/oauth/token') {
      if (m !== 'POST') throw apiErr(405, 'method_not_allowed', 'Use POST.', null, { allow: 'POST' });
      const b = parseBody(await readBody(req), req.headers['content-type']);
      try {
        if (b.grant_type === 'client_credentials') {
          const c = checkClientAuth(req, b);
          if (c.token_endpoint_auth_method === 'none') throw oerr(401, 'invalid_client', 'Public clients cannot use client_credentials.');
          const scope = String(b.scope || Object.keys(SCOPES).join(' ')).split(' ').filter(s => SCOPES[s]).join(' ');
          if (!scope) throw oerr(400, 'invalid_scope', 'Unknown scope.');
          return send(res, 200, issueTokens(c.client_id, scope, false));
        }
        if (b.grant_type === 'authorization_code') {
          const code = verify(b.code, 'code');
          if (!code) throw oerr(400, 'invalid_grant', 'The authorization code is invalid or expired.');
          const c = checkClientAuth(req, Object.assign({}, b, { client_id: b.client_id || code.client_id }));
          if (c.client_id !== code.client_id) throw oerr(400, 'invalid_grant', 'Code was issued to another client.');
          if (b.redirect_uri !== code.redirect_uri) throw oerr(400, 'invalid_grant', 'redirect_uri does not match.');
          const ver = b.code_verifier || '';
          if (b64u(crypto.createHash('sha256').update(ver).digest()) !== code.cc) throw oerr(400, 'invalid_grant', 'PKCE verification failed.');
          revoke(code.jti, code.exp);
          return send(res, 200, issueTokens(c.client_id, code.scope, true));
        }
        if (b.grant_type === 'refresh_token') {
          const r = verify(b.refresh_token, 'refresh');
          if (!r) throw oerr(400, 'invalid_grant', 'Refresh token invalid, expired or revoked.');
          revoke(r.jti, r.exp);
          return send(res, 200, issueTokens(r.client_id, r.scope, true));
        }
        throw oerr(400, 'unsupported_grant_type', 'Supported: authorization_code, client_credentials, refresh_token.');
      } catch (e) {
        if (e.oauth) return send(res, e.status, Object.assign(e.oauth, { hint: 'See ' + SITE + '/auth.md' }), e.status === 401 ? { 'WWW-Authenticate': 'Basic realm="ltd24"' } : {});
        throw e;
      }
    }
    if (p === '/oauth/revoke') {
      if (m !== 'POST') throw apiErr(405, 'method_not_allowed', 'Use POST.', null, { allow: 'POST' });
      const b = parseBody(await readBody(req), req.headers['content-type']);
      const t = verify(b.token);
      if (t && t.jti) revoke(t.jti, t.exp);
      res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end('{}');
    }
    if (p === '/oauth/introspect') {
      if (m !== 'POST') throw apiErr(405, 'method_not_allowed', 'Use POST.', null, { allow: 'POST' });
      const b = parseBody(await readBody(req), req.headers['content-type']);
      const t = verify(b.token);
      return send(res, 200, t ? { active: true, client_id: t.client_id, scope: t.scope, exp: t.exp, token_type: t.typ === 'access' ? 'Bearer' : t.typ } : { active: false });
    }

    throw apiErr(404, 'not_found', 'Nothing at ' + p + '.', 'Start at ' + BASE + '/ (index) or ' + BASE + '/openapi.json.');
  } catch (e) {
    if (!e.status) { try { console.error(reqId, e && e.stack); } catch (x) {} }
    return sendErr(res, e, reqId);
  }
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => { try { console.log('Ltd24 agent API listening on ' + PORT); } catch (e) {} });
module.exports = server;
