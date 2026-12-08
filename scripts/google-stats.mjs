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
  const url = `https://analyticsdata.googleapis.com/v1beta/properties/${GA_PROPERTY}:runReport`;
  const dateRanges = [{ startDate: '30daysAgo', endDate: 'today' }];
  const rad = (j) => (j.rows ?? []).map((r) => [...r.dimensionValues.map((d) => d.value), ...r.metricValues.map((m) => Number(m.value))]);
  const metrics = [{ name: 'activeUsers' }, { name: 'sessions' }, { name: 'screenPageViews' }];
  const [dag, kilde, side] = await Promise.all([
    post(url, tok, { dateRanges, dimensions: [{ name: 'date' }], metrics, orderBys: [{ dimension: { dimensionName: 'date' } }] }),
    post(url, tok, { dateRanges, dimensions: [{ name: 'sessionSourceMedium' }], metrics: [{ name: 'sessions' }, { name: 'activeUsers' }], orderBys: [{ metric: { metricName: 'sessions' }, desc: true }], limit: 15 }),
    post(url, tok, { dateRanges, dimensions: [{ name: 'pagePath' }], metrics: [{ name: 'screenPageViews' }, { name: 'activeUsers' }], orderBys: [{ metric: { metricName: 'screenPageViews' }, desc: true }], limit: 15 }),
  ]);
  return { property: GA_PROPERTY, per_dag: rad(dag).map(([d, brukere, okter, visninger]) => ({ dag: `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6)}`, brukere, okter, visninger })),
    kilder: rad(kilde).map(([k, okter, brukere]) => ({ kilde: k, okter, brukere })), sider: rad(side).map(([s, visninger, brukere]) => ({ side: s, visninger, brukere })) };
}

async function sc(tok) {
  let sisteFeil;
  for (const site of SC_SITER) {
    try {
      const url = `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(site)}/searchAnalytics/query`;
      const base = { startDate: dagerSiden(30), endDate: dagerSiden(2), dimensionFilterGroups: [{ filters: [{ dimension: 'page', operator: 'contains', expression: VERT }] }] };
      const rad = (j, f) => (j.rows ?? []).map((r) => f(r));
      const tall = (r) => ({ klikk: r.clicks, visninger: r.impressions, ctr: Math.round(r.ctr * 1000) / 10, posisjon: Math.round(r.position * 10) / 10 });
      const [dag, sok, side] = await Promise.all([
        post(url, tok, { ...base, dimensions: ['date'], rowLimit: 60 }),
        post(url, tok, { ...base, dimensions: ['query'], rowLimit: 15 }),
        post(url, tok, { ...base, dimensions: ['page'], rowLimit: 15 }),
      ]);
      return { site, per_dag: rad(dag, (r) => ({ dag: r.keys[0], ...tall(r) })).sort((a, b) => a.dag.localeCompare(b.dag)),
        sok: rad(sok, (r) => ({ sok: r.keys[0], ...tall(r) })), sider: rad(side, (r) => ({ side: r.keys[0], ...tall(r) })) };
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
