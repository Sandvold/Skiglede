// Henter nøkkeltall for skiglede.sandvold.as fra Google Analytics 4 (Data API) og Search Console, og lagrer dem i Neon (tabellen ekstern_stats).
// Nøkkelen (JSON for tjenestekonto) kommer fra miljøvariabelen GOOGLE_SA_JSON (GitHub-hemmelighet) og skrives aldri ut. Databasen: DATABASE_URL (rollen vaer_skriver).
// Tjenestekontoen må være lagt til som leser i Analytics-egenskapen og i Search Console, og «Google Analytics Data API» og «Search Console API» må være slått på i Google Cloud-prosjektet.
//   node scripts/google-stats.mjs
import { createPrivateKey, sign } from 'node:crypto';
import pg from 'pg';

const GA_PROPERTY = process.env.GA_PROPERTY || '566366746';
const SC_SITER = ['https://skiglede.sandvold.as/', 'sc-domain:sandvold.as'];
const VERT = 'skiglede.sandvold.as';

const sa = (() => { try { return JSON.parse(process.env.GOOGLE_SA_JSON || ''); } catch { return null; } })();
if (!sa?.private_key) { console.error('GOOGLE_SA_JSON mangler eller er ugyldig: legg JSON-filen for tjenestekontoen inn som hemmelighet i GitHub.'); process.exit(2); }
if (!process.env.DATABASE_URL) { console.error('DATABASE_URL mangler.'); process.exit(2); }

const b64 = (b) => Buffer.from(b).toString('base64url');
async function token() {
  const nå = Math.floor(Date.now() / 1000);
  const inn = `${b64(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))}.${b64(JSON.stringify({ iss: sa.client_email, scope: 'https://www.googleapis.com/auth/analytics.readonly https://www.googleapis.com/auth/webmasters.readonly', aud: 'https://oauth2.googleapis.com/token', iat: nå, exp: nå + 3000 }))}`;
  const jwt = `${inn}.${b64(sign('RSA-SHA256', Buffer.from(inn), createPrivateKey(sa.private_key)))}`;
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: jwt }) });
  const j = await r.json();
  if (!r.ok) throw new Error(`token: ${j.error_description || j.error || r.status}`);
  return j.access_token;
}

const dato = (d) => d.toISOString().slice(0, 10);
const dagerSiden = (n) => dato(new Date(Date.now() - n * 864e5));

async function post(url, tok, body) {
  const r = await fetch(url, { method: 'POST', headers: { Authorization: `Bearer ${tok}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(`${r.status} ${j.error?.message || r.statusText}`); e.status = r.status; throw e; }
  return j;
}

async function ga(tok) {
  const base = `https://analyticsdata.googleapis.com/v1beta/properties/${GA_PROPERTY}`;
  const url = `${base}:runReport`;
  const dateRanges = [{ startDate: '30daysAgo', endDate: 'today' }];
  const rad = (j) => (j.rows ?? []).map((r) => [...r.dimensionValues.map((d) => d.value), ...r.metricValues.map((m) => Number(m.value))]);
  const metrics = [{ name: 'activeUsers' }, { name: 'sessions' }, { name: 'screenPageViews' }];
  const topp = (dim, metric = 'sessions', limit = 10) => post(url, tok, { dateRanges, dimensions: dim.map((name) => ({ name })), metrics: [{ name: metric }, { name: 'activeUsers' }], orderBys: [{ metric: { metricName: metric }, desc: true }], limit });
  const [dag, kilde, side, land, by, enhet, nyGammel, nedlast, nå] = await Promise.all([
    post(url, tok, { dateRanges, dimensions: [{ name: 'date' }], metrics, orderBys: [{ dimension: { dimensionName: 'date' } }] }),
    topp(['sessionSourceMedium'], 'sessions', 15),
    topp(['pagePath'], 'screenPageViews', 15),
    topp(['country']),
    topp(['city']),
    topp(['deviceCategory', 'operatingSystem']),
    topp(['newVsReturning']),
    post(url, tok, { dateRanges, dimensions: [{ name: 'eventName' }], metrics: [{ name: 'eventCount' }], dimensionFilter: { filter: { fieldName: 'eventName', inListFilter: { values: ['last_ned_ios', 'last_ned_android'] } } } }),
    post(`${base}:runRealtimeReport`, tok, { metrics: [{ name: 'activeUsers' }] }),
  ]);
  return { property: GA_PROPERTY,
    per_dag: rad(dag).map(([d, brukere, okter, visninger]) => ({ dag: `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6)}`, brukere, okter, visninger })),
    kilder: rad(kilde).map(([k, okter, brukere]) => ({ kilde: k, okter, brukere })),
    sider: rad(side).map(([s, visninger, brukere]) => ({ side: s, visninger, brukere })),
    land: rad(land).map(([k, okter, brukere]) => ({ navn: k, okter, brukere })),
    byer: rad(by).map(([k, okter, brukere]) => ({ navn: k, okter, brukere })),
    enheter: rad(enhet).map(([k, os, okter, brukere]) => ({ navn: `${k} ${os}`, okter, brukere })),
    ny_gjenbruk: rad(nyGammel).map(([k, okter, brukere]) => ({ navn: k, okter, brukere })),
    nedlastinger: rad(nedlast).map(([k, antall]) => ({ navn: k.replace('last_ned_', ''), antall })),
    aktive_na: Number(nå.rows?.[0]?.metricValues?.[0]?.value ?? 0) };
}

async function sc(tok) {
  let sisteFeil;
  for (const site of SC_SITER) {
    try {
      const enc = encodeURIComponent(site);
      const url = `https://www.googleapis.com/webmasters/v3/sites/${enc}/searchAnalytics/query`;
      const filt = (...ekstra) => [{ filters: [{ dimension: 'page', operator: 'contains', expression: VERT }, ...ekstra] }];
      const base = { startDate: dagerSiden(30), endDate: dagerSiden(2), dimensionFilterGroups: filt() };
      const rad = (j, f) => (j.rows ?? []).map((r) => f(r));
      const tall = (r) => ({ klikk: r.clicks, visninger: r.impressions, ctr: Math.round(r.ctr * 1000) / 10, posisjon: Math.round(r.position * 10) / 10 });
      const [dag, sok, side, omr, land, enhet, kart] = await Promise.all([
        post(url, tok, { ...base, dimensions: ['date'], rowLimit: 60 }),
        post(url, tok, { ...base, dimensions: ['query'], rowLimit: 250 }),
        post(url, tok, { ...base, dimensions: ['page'], rowLimit: 15 }),
        post(url, tok, { ...base, dimensionFilterGroups: filt({ dimension: 'page', operator: 'contains', expression: '/omrade/' }), dimensions: ['page'], rowLimit: 15 }),
        post(url, tok, { ...base, dimensions: ['country'], rowLimit: 10 }),
        post(url, tok, { ...base, dimensions: ['device'], rowLimit: 5 }),
        fetch(`https://www.googleapis.com/webmasters/v3/sites/${enc}/sitemaps`, { headers: { Authorization: `Bearer ${tok}` } }).then((r) => r.json()).catch(() => ({})),
      ]);
      const alleSok = rad(sok, (r) => ({ sok: r.keys[0], ...tall(r) }));
      return { site,
        per_dag: rad(dag, (r) => ({ dag: r.keys[0], ...tall(r) })).sort((a, b) => a.dag.localeCompare(b.dag)),
        sok: alleSok.slice(0, 15),
        lav_ctr: alleSok.filter((r) => r.visninger >= 3 && r.ctr < 5).sort((a, b) => b.visninger - a.visninger).slice(0, 10),
        sider: rad(side, (r) => ({ side: r.keys[0], ...tall(r) })),
        omrader: rad(omr, (r) => ({ side: r.keys[0], ...tall(r) })),
        land: rad(land, (r) => ({ navn: r.keys[0], ...tall(r) })),
        enheter: rad(enhet, (r) => ({ navn: r.keys[0], ...tall(r) })),
        sitemaps: (kart.sitemap ?? []).map((s) => ({ side: s.path, sendt: (s.contents ?? []).reduce((t, c) => t + Number(c.submitted ?? 0), 0), indeksert: (s.contents ?? []).reduce((t, c) => t + Number(c.indexed ?? 0), 0), feil: Number(s.errors ?? 0), advarsler: Number(s.warnings ?? 0), sist: s.lastDownloaded ?? null })) };
    } catch (e) { sisteFeil = e; if (e.status !== 403 && e.status !== 404) break; }
  }
  throw sisteFeil;
}

const db = new pg.Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
await db.connect();
let feil = 0;
try {
  const tok = await token();
  for (const [navn, fn] of [['ga', ga], ['sc', sc]]) {
    let data;
    try { data = await fn(tok); console.log(`${navn}: ok (${data.per_dag.length} dager)`); }
    catch (e) { feil++; data = { feil: String(e.message || e).slice(0, 300) }; console.error(`${navn}: ${data.feil}`); }
    await db.query('insert into public.ekstern_stats (kilde, hentet, data) values ($1, now(), $2) on conflict (kilde) do update set hentet = now(), data = excluded.data', [navn, JSON.stringify(data)]);
  }
} catch (e) { feil++; console.error(String(e.message || e)); }
await db.end();
process.exit(feil ? 1 : 0);
