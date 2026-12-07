// Google Play Developer API for Skiglede. Bruk: node scripts/play.mjs <kommando> [argumenter] [--skriv]
// Nøkkelen (JSON for tjenestekonto) kommer fra miljøvariabelen PLAY_SA_JSON (GitHub-hemmelighet) og skrives aldri ut.
// Uten --skriv gjøres ingen endringer.
//
// Kommandoer:
//   abonnement                           abonnement (Premium/Pro) som finnes i Play Console
//   status                               spor (tracks) med versjonskoder og status
//   bildeurler [språk]                   offentlige adresser til oppføringens bilder
//   hent                                 butikktekster per språk
//   tekster <fil.json> [språk]           oppdater title, shortDescription, fullDescription (standard språk: no-NO)
//   bunt <url til .aab på expo.dev> <spor> [status] [notatfil.txt]   last opp bygget og lag en utgivelse (standard status: draft = utkast, ingen utrulling)
//   skjermbilder <type> <mappe> [språk]  type: phoneScreenshots | sevenInchScreenshots | tenInchScreenshots | featureGraphic | icon; erstatter eksisterende
import { createPrivateKey, sign } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const PAKKE = process.env.PLAY_PACKAGE || 'no.sandvold.skiglede';
const sa = (() => { try { return JSON.parse(process.env.PLAY_SA_JSON || ''); } catch { return null; } })();
if (!sa?.private_key) { console.error('PLAY_SA_JSON mangler eller er ugyldig: legg JSON-filen for tjenestekontoen inn som hemmelighet i GitHub.'); process.exit(2); }
const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const SKRIV = process.argv.includes('--skriv');
const b64 = (b) => Buffer.from(b).toString('base64url');

async function adgang() {
  const nå = Math.floor(Date.now() / 1000);
  const inn = `${b64(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))}.${b64(JSON.stringify({ iss: sa.client_email, scope: 'https://www.googleapis.com/auth/androidpublisher', aud: 'https://oauth2.googleapis.com/token', iat: nå, exp: nå + 3000 }))}`;
  const jwt = `${inn}.${b64(sign('RSA-SHA256', Buffer.from(inn), createPrivateKey(sa.private_key)))}`;
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: jwt }) });
  const j = await r.json();
  if (!j.access_token) throw new Error('Innlogging feilet: ' + JSON.stringify(j).slice(0, 300));
  return j.access_token;
}
let TOK;
const BASE = `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${PAKKE}`;
async function api(metode, sti, body, rå) {
  const r = await fetch(sti.startsWith('http') ? sti : `${BASE}/${sti}`, { method: metode, headers: { Authorization: `Bearer ${TOK}`, ...(body && !rå ? { 'Content-Type': 'application/json' } : {}), ...(rå ? { 'Content-Type': rå } : {}) }, body: rå ? body : body ? JSON.stringify(body) : undefined });
  const t = await r.text();
  if (!r.ok) throw new Error(`${metode} ${sti.split('?')[0].replace(BASE, '')} -> HTTP ${r.status}: ${t.slice(0, 500)}`);
  return t ? JSON.parse(t) : null;
}
async function medEdit(f, commit) {
  const e = await api('POST', 'edits', {});
  try {
    const ut = await f(e.id);
    if (commit) { await api('POST', `edits/${e.id}:commit`); console.log('endringene er lagret i Play Console'); }
    return ut;
  } finally {
    if (!commit) await api('DELETE', `edits/${e.id}`).catch(() => {});
  }
}

const kommandoer = {
  async bunt(url, spor = 'production', status = 'draft', notatfil) {
    if (!/^https:\/\/expo\.dev\/artifacts\/eas\/[\w-]+\.aab$/.test(url || '')) throw new Error('Gi adressen til en .aab fra expo.dev/artifacts/eas/');
    if (!['draft', 'completed'].includes(status)) throw new Error('status må være draft eller completed');
    const r = await fetch(url);
    if (!r.ok) throw new Error('Nedlasting feilet: HTTP ' + r.status);
    const data = Buffer.from(await r.arrayBuffer());
    console.log(`lastet ned ${(data.length / 1048576).toFixed(1)} MB; spor ${spor}, status ${status}`);
    if (!SKRIV) return console.log('tørrkjøring: ingenting lastet opp (bruk --skriv)');
    const notater = notatfil ? readFileSync(notatfil, 'utf8').trim() : '';
    await medEdit(async (id) => {
      const b = await api('POST', `https://androidpublisher.googleapis.com/upload/androidpublisher/v3/applications/${PAKKE}/edits/${id}/bundles?uploadType=media`, data, 'application/octet-stream');
      console.log('bunt lastet opp, versionCode ' + b.versionCode);
      const rel = { name: `${b.versionCode}`, versionCodes: [String(b.versionCode)], status, ...(notater ? { releaseNotes: [{ language: 'no-NO', text: notater }] } : {}) };
      const nå = await api('GET', `edits/${id}/tracks/${spor}`).catch(() => ({ releases: [] }));
      const beholdt = (nå.releases ?? []).filter((x) => !(x.versionCodes ?? []).includes(String(b.versionCode)) && x.status !== 'draft');
      await api('PUT', `edits/${id}/tracks/${spor}`, { track: spor, releases: [...beholdt, rel] });
      console.log(`utgivelse lagt på spor ${spor} som ${status}`);
    }, true);
  },
  async status() {
    await medEdit(async (id) => {
      const t = await api('GET', `edits/${id}/tracks`);
      for (const s of t.tracks ?? []) for (const r of s.releases ?? []) console.log(`spor ${s.track}: ${r.name ?? ''} versjonskoder [${(r.versionCodes ?? []).join(', ')}] status ${r.status}`);
    });
  },
  async abonnement() {
    const r = await api('GET', 'subscriptions');
    if (!r.subscriptions?.length) console.log('ingen abonnement er opprettet i Play Console');
    for (const x of r.subscriptions ?? []) console.log(`abonnement ${x.productId}: ${(x.listings ?? []).map((l) => l.title).join(' / ')}; grunnplaner: ${(x.basePlans ?? []).map((b) => `${b.basePlanId} ${b.state} ${b.autoRenewingBasePlanType?.billingPeriodDuration ?? ''}`).join(', ')}`);
  },
  async hent(full) {
    await medEdit(async (id) => {
      const l = await api('GET', `edits/${id}/listings`);
      for (const x of l.listings ?? []) {
        console.log(`${x.language}: tittel "${x.title}" (${(x.title ?? '').length}), kort (${(x.shortDescription ?? '').length}): ${x.shortDescription}, full (${(x.fullDescription ?? '').length}): ${full ? '\n' + x.fullDescription : (x.fullDescription ?? '').replace(/\s+/g, ' ').slice(0, 100) + ' ...'}`);
        for (const tp of ['phoneScreenshots', 'sevenInchScreenshots', 'tenInchScreenshots', 'featureGraphic', 'icon']) {
          const im = await api('GET', `edits/${id}/listings/${x.language}/${tp}`).catch(() => ({}));
          if (im.images?.length) console.log(`  ${tp}: ${im.images.length} bilder`);
        }
      }
    });
  },
  async bildeurler(språk = 'no-NO') {
    await medEdit(async (id) => {
      for (const tp of ['phoneScreenshots', 'sevenInchScreenshots', 'tenInchScreenshots', 'featureGraphic', 'icon']) {
        const im = await api('GET', `edits/${id}/listings/${språk}/${tp}`).catch(() => ({}));
        for (const b of im.images ?? []) console.log(`${tp} ${b.id} ${b.url}`);
      }
    });
  },
  async tekster(fil, språk = 'no-NO') {
    const ny = JSON.parse(readFileSync(fil, 'utf8'));
    await medEdit(async (id) => {
      const nå = await api('GET', `edits/${id}/listings/${språk}`).catch(() => ({}));
      const kropp = { language: språk, title: nå.title, shortDescription: nå.shortDescription, fullDescription: nå.fullDescription, ...Object.fromEntries(Object.entries(ny).filter(([k]) => ['title', 'shortDescription', 'fullDescription'].includes(k))) };
      if ((kropp.title ?? '').length > 30) throw new Error('title er over 30 tegn');
      if ((kropp.shortDescription ?? '').length > 80) throw new Error('shortDescription er over 80 tegn');
      if ((kropp.fullDescription ?? '').length > 4000) throw new Error('fullDescription er over 4000 tegn');
      for (const k of ['title', 'shortDescription', 'fullDescription']) console.log(`${k}: ${(nå[k] ?? '') === (kropp[k] ?? '') ? 'uendret' : `endres (${(nå[k] ?? '').length} -> ${(kropp[k] ?? '').length} tegn)`}`);
      if (!SKRIV) return console.log('[tørrkjøring] ingenting endret (legg til --skriv)');
      await api('PUT', `edits/${id}/listings/${språk}`, kropp);
    }, SKRIV);
  },
  async skjermbilder(type, mappe, språk = 'no-NO') {
    const filer = readdirSync(mappe).filter((f) => /\.(png|jpe?g)$/i.test(f)).sort();
    if (!filer.length) throw new Error('Ingen bilder i ' + mappe);
    console.log(`${filer.length} bilder til ${type} (${språk}): ${filer.join(', ')}; eksisterende bilder erstattes`);
    await medEdit(async (id) => {
      if (!SKRIV) return console.log('[tørrkjøring] ingenting endret (legg til --skriv)');
      await api('DELETE', `edits/${id}/listings/${språk}/${type}`);
      for (const f of filer) {
        await api('POST', `https://androidpublisher.googleapis.com/upload/androidpublisher/v3/applications/${PAKKE}/edits/${id}/listings/${språk}/${type}?uploadType=media`, readFileSync(join(mappe, f)), /\.png$/i.test(f) ? 'image/png' : 'image/jpeg');
        console.log('lastet opp ' + f);
      }
    }, SKRIV);
  },
};

const [k = 'status', ...rest] = args;
if (!kommandoer[k]) { console.error('Ukjent kommando: ' + k); process.exit(1); }
try { TOK = await adgang(); await kommandoer[k](...rest); } catch (e) { console.error('FEIL: ' + e.message.replace(/Bearer [\w.-]+/g, 'Bearer ***')); process.exit(1); }
