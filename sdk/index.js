'use strict';
/**
 * Ltd24 SDK – official client for the Ltd24 public API (https://ltd24.co.uk/developers).
 * No dependencies; needs Node 18+ (global fetch) or a browser.
 */
const DEFAULT_BASE = 'https://ltd24.co.uk/api';

class Ltd24Error extends Error {
  constructor(status, problem) {
    super((problem && (problem.detail || problem.title)) || ('HTTP ' + status));
    this.name = 'Ltd24Error'; this.status = status; this.problem = problem || null;
  }
}

class Ltd24 {
  /** @param {{baseUrl?: string, sandbox?: boolean, language?: string, token?: string, fetch?: Function}} [opts] */
  constructor(opts) {
    opts = opts || {};
    this.baseUrl = (opts.baseUrl || DEFAULT_BASE).replace(/\/$/, '') + (opts.sandbox ? '/sandbox' : '');
    this.language = opts.language || 'en';
    this.token = opts.token || null;
    this._fetch = opts.fetch || (typeof fetch !== 'undefined' ? fetch.bind(globalThis) : null);
    if (!this._fetch) throw new Error('No fetch available: use Node 18+ or pass opts.fetch');
  }
  async _req(method, path, query, body, headers) {
    const u = new URL(this.baseUrl + path);
    const q = Object.assign({ language: this.language }, query || {});
    for (const k of Object.keys(q)) if (q[k] !== undefined && q[k] !== null) u.searchParams.set(k, String(q[k]));
    const h = Object.assign({ Accept: 'application/json', 'User-Agent': 'ltd24-sdk/1.0.0' }, headers || {});
    if (this.token) h.Authorization = 'Bearer ' + this.token;
    if (body) h['Content-Type'] = 'application/json';
    const r = await this._fetch(u.toString(), { method, headers: h, body: body ? JSON.stringify(body) : undefined });
    const text = await r.text(); let data = null; try { data = text ? JSON.parse(text) : null; } catch (e) { data = text; }
    if (!r.ok) throw new Ltd24Error(r.status, data);
    return data;
  }
  /** Company details: who Ltd24 is, offices, contacts. */
  company() { return this._req('GET', '/v1/company'); }
  /** Supported jurisdictions (uk, ie, us, es). */
  jurisdictions() { return this._req('GET', '/v1/jurisdictions'); }
  /** All plans and prices (EUR) for a country: 'uk' | 'ie' | 'us' | 'es'. */
  plans(country) { return this._req('GET', '/v1/plans/' + encodeURIComponent(country)); }
  /** Compare countries; pass an array like ['uk','ie'] or nothing for all. */
  compare(countries) { return this._req('GET', '/v1/compare', countries ? { countries: [].concat(countries).join(',') } : {}); }
  /** Recommend a plan. Example: recommend({ country: 'uk', needs_vat: true, trading: true }). */
  recommend(facts) { return this._req('GET', '/v1/recommendations', facts || {}); }
  /** Search Ltd24 guides and articles, with cursor pagination. */
  search(q, opts) { opts = opts || {}; return this._req('GET', '/v1/search', { q, limit: opts.limit, cursor: opts.cursor }); }
  /** Iterate over every search result, following next_cursor. */
  async *searchAll(q, opts) {
    let cursor; do { const r = await this.search(q, Object.assign({}, opts, { cursor })); for (const it of (r.results || r.items || [])) yield it; cursor = r.page && r.page.has_more ? r.page.next_cursor : null; } while (cursor);
  }
  /** Ask a question in natural language (NLWeb /ask). */
  ask(text) { return this._req('POST', '/ask', null, { query: { text }, language: this.language }); }
  /** Latest Trustpilot reviews shown on the site. */
  reviews(opts) { opts = opts || {}; return this._req('GET', '/v1/reviews', { limit: opts.limit, min_rating: opts.minRating }); }
  /** Free consultation booking link (needs an OAuth token with scope booking:write). */
  bookingLink(input, idempotencyKey) { return this._req('POST', '/v1/booking-links', null, input || {}, idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : null); }
}

module.exports = Ltd24;
module.exports.Ltd24 = Ltd24;
module.exports.Ltd24Error = Ltd24Error;
module.exports.default = Ltd24;
