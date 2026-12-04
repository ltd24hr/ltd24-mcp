#!/usr/bin/env node
'use strict';
const Ltd24 = require('./index.js');
const HELP = `ltd24 – official Ltd24 command-line tool (https://ltd24.co.uk/developers)

Usage:
  ltd24 plans <uk|ie|us|es>            Plans and prices for a country
  ltd24 compare [uk,ie,us,es]          Compare countries
  ltd24 recommend <country> [k=v ...]  Recommend a plan (e.g. needs_vat=true trading=true)
  ltd24 search <words...>              Search Ltd24 guides and articles
  ltd24 ask <question...>              Ask in natural language
  ltd24 company                        Company details and contacts
  ltd24 mcp                            How to connect the Ltd24 MCP server

Options:
  --lang=<it|en|es|fr|de|pt>   Language (default en)
  --sandbox                    Use the sandbox API
  --json                       Print raw JSON
  -h, --help                   Show this help
`;
function parse(argv) {
  const o = { lang: 'en', json: false, sandbox: false, args: [] };
  for (const a of argv) {
    if (a === '-h' || a === '--help') o.help = true;
    else if (a === '--json') o.json = true;
    else if (a === '--sandbox') o.sandbox = true;
    else if (a.startsWith('--lang=')) o.lang = a.slice(7);
    else o.args.push(a);
  }
  return o;
}
function eur(v) { return v == null ? '' : '€' + v; }
function priceText(pr) {
  if (pr == null) return '';
  if (typeof pr !== 'object') return eur(pr);
  if (pr.text) return pr.text;
  const parts = [];
  if (pr.monthly_eur != null) parts.push(eur(pr.monthly_eur) + '/month');
  if (pr.yearly_eur != null) parts.push(eur(pr.yearly_eur) + '/year');
  if (pr.one_off_eur != null) parts.push(eur(pr.one_off_eur) + ' one-off');
  if (pr.amount_eur != null) parts.push(eur(pr.amount_eur));
  return parts.join(' · ');
}
function printPlans(d) {
  const plans = d.plans || [];
  if (!plans.length) return console.log(JSON.stringify(d, null, 2));
  console.log((d.country_name || d.country) + (d.entity ? ' – ' + d.entity : '') + '\n');
  for (const p of plans) {
    const pt = priceText(p.price);
    console.log('- ' + (p.name || p.id) + (pt ? '  ' + pt : ''));
    if (p.for) console.log('  ' + p.for);
  }
  if (d.disclaimer) console.log('\n' + d.disclaimer);
}
(async () => {
  const o = parse(process.argv.slice(2));
  const [cmd, ...rest] = o.args;
  if (o.help || !cmd) { process.stdout.write(HELP); return; }
  const api = new Ltd24({ language: o.lang, sandbox: o.sandbox });
  let out;
  switch (cmd) {
    case 'plans': if (!rest[0]) throw new Error('Which country? uk, ie, us or es'); out = await api.plans(rest[0]); if (!o.json) return printPlans(out); break;
    case 'compare': out = await api.compare(rest[0] ? rest[0].split(',') : undefined); break;
    case 'recommend': {
      if (!rest[0]) throw new Error('Which country? uk, ie, us or es');
      const facts = { country: rest[0] };
      for (const kv of rest.slice(1)) { const i = kv.indexOf('='); if (i > 0) facts[kv.slice(0, i)] = kv.slice(i + 1); }
      out = await api.recommend(facts); break;
    }
    case 'search': out = await api.search(rest.join(' ')); if (!o.json) { for (const r of (out.results || out.items || [])) console.log('- ' + (r.name || r.title) + '\n  ' + r.url); return; } break;
    case 'ask': out = await api.ask(rest.join(' ')); if (!o.json) { for (const r of (out.results || [])) console.log('- ' + (r.name || r.title) + '\n  ' + r.url); return; } break;
    case 'company': out = await api.company(); break;
    case 'mcp': console.log('Ltd24 MCP server (Streamable HTTP, no key): https://ltd24.co.uk/api/mcp\nRegistry name: uk.co.ltd24/ltd24\nClaude Code: claude mcp add --transport http ltd24 https://ltd24.co.uk/api/mcp\nDocs: https://ltd24.co.uk/mcp'); return;
    default: process.stdout.write(HELP); process.exitCode = 1; return;
  }
  console.log(JSON.stringify(out, null, 2));
})().catch(e => { console.error('ltd24: ' + e.message); process.exitCode = 1; });
