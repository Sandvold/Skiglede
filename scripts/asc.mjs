// App Store Connect API for Skiglede. Bruk: node scripts/asc.mjs <kommando> [argumenter] [--skriv]
// Uten --skriv gjør skrivekommandoene bare en tørrkjøring (viser hva som ville blitt endret).
// Nøkkelen kommer fra miljøvariabelen ASC_KEY_P8 (GitHub-hemmelighet) og skrives aldri ut.
//
// Kommandoer:
//   status                                   versjoner og bygg
//   hent <versjon>                           tekster, nøkkelord og skjermbildesett for versjonen
//   tekster <versjon> <fil.json>             oppdater tekster (description, keywords, whatsNew, promotionalText, marketingUrl, supportUrl)
//   appinfo <fil.json>                       oppdater navn og undertittel (name, subtitle)
//   skjermbilder <versjon> <visningstype> <mappe> [--erstatt]   last opp PNG/JPG fra mappen (sortert på filnavn)
//   slett-skjermbildesett <versjon> <visningstype>   slett hele skjermbildesettet (f.eks. gammelt APP_IPHONE_61)
//   bygg <versjon> <byggnummer>              velg bygg for versjonen
//   ny-versjon <versjon>                     lag ny versjon (manuell utgivelse)
// Innsending til review gjøres ikke her.
import { createHash, createPrivateKey, sign } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const KEY_ID = process.env.ASC_KEY_ID || 'Z23J4V7RFV';
const ISSUER = process.env.ASC_ISSUER_ID || 'c6267f3a-8a40-44e6-bf5e-7255d770f4eb';
const APP_ID = process.env.ASC_APP_ID || '6837495352';
const LOCALE = process.env.ASC_LOCALE || 'no';
const pem = (process.env.ASC_KEY_P8 || '').replace(/\\n/g, '\n').trim();
if (!pem) { console.error('ASC_KEY_P8 mangler: legg den inn som hemmelighet i GitHub (Settings > Secrets and variables > Actions).'); process.exit(2); }

const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const flagg = new Set(process.argv.slice(2).filter((a) => a.startsWith('--')));
const SKRIV = flagg.has('--skriv');

const b64 = (b) => Buffer.from(b).toString('base64url');
function token() {
  const nå = Math.floor(Date.now() / 1000);
  const inn = `${b64(JSON.stringify({ alg: 'ES256', kid: KEY_ID, typ: 'JWT' }))}.${b64(JSON.stringify({ iss: ISSUER, iat: nå, exp: nå + 600, aud: 'appstoreconnect-v1' }))}`;
  return `${inn}.${b64(sign('sha256', Buffer.from(inn), { key: createPrivateKey(pem), dsaEncoding: 'ieee-p1363' }))}`;
}
async function api(metode, sti, body) {
  const r = await fetch(`https://api.appstoreconnect.apple.com/v1/${sti}`, { method: metode, headers: { Authorization: `Bearer ${token()}`, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const t = await r.text();
  if (!r.ok) throw new Error(`${metode} ${sti.split('?')[0]} -> HTTP ${r.status}: ${t.slice(0, 600)}`);
  return t ? JSON.parse(t) : null;
}
const les = (sti) => api('GET', sti);
const tørr = (tekst) => console.log(`[tørrkjøring] ${tekst} (legg til --skriv for å gjøre det)`);

async function versjon(v) {
  const r = await les(`apps/${APP_ID}/appStoreVersions?filter[versionString]=${encodeURIComponent(v)}&limit=5`);
  if (!r.data.length) throw new Error(`Fant ikke versjon ${v}`);
  return r.data[0];
}
async function lokalisering(v) {
  const ver = await versjon(v);
  const l = await les(`appStoreVersions/${ver.id}/appStoreVersionLocalizations`);
  const rad = l.data.find((x) => x.attributes.locale === LOCALE) ?? l.data[0];
  if (!rad) throw new Error('Fant ingen lokalisering');
  return { ver, rad };
}
const redigerbar = (s) => ['PREPARE_FOR_SUBMISSION', 'DEVELOPER_REJECTED', 'REJECTED', 'METADATA_REJECTED', 'WAITING_FOR_REVIEW', 'INVALID_BINARY'].includes(s);
const kort = (s, n = 70) => (s ?? '').replace(/\s+/g, ' ').slice(0, n);

async function status() {
  const v = await les(`apps/${APP_ID}/appStoreVersions?limit=10`);
  for (const x of v.data) console.log(`versjon ${x.attributes.versionString}: ${x.attributes.appStoreState} (${x.attributes.platform}), opprettet ${x.attributes.createdDate}`);
  const b = await les(`builds?filter[app]=${APP_ID}&sort=-uploadedDate&limit=8`);
  for (const x of b.data) console.log(`bygg ${x.attributes.version} lastet opp ${x.attributes.uploadedDate}, ${x.attributes.processingState}`);
}

async function hent(v) {
  const { ver, rad } = await lokalisering(v);
  console.log(`versjon ${v}: ${ver.attributes.appStoreState}, språk ${rad.attributes.locale}`);
  for (const k of ['keywords', 'marketingUrl', 'supportUrl', 'promotionalText', 'whatsNew']) console.log(`${k} (${(rad.attributes[k] ?? '').length}): ${kort(rad.attributes[k], 200)}`);
  console.log(`description (${(rad.attributes.description ?? '').length}): ${kort(rad.attributes.description, 120)} ...`);
  const sett = await les(`appStoreVersionLocalizations/${rad.id}/appScreenshotSets`);
  for (const s of sett.data) {
    const sk = await les(`appScreenshotSets/${s.id}/appScreenshots`);
    console.log(`skjermbildesett ${s.attributes.screenshotDisplayType}: ${sk.data.map((x) => `${x.attributes.fileName} [${x.attributes.assetDeliveryState?.state}]`).join(', ')}`);
  }
  const info = await les(`apps/${APP_ID}/appInfos`);
  for (const i of info.data) {
    const il = await les(`appInfos/${i.id}/appInfoLocalizations`);
    for (const l of il.data) console.log(`appinfo ${i.attributes.appStoreState} ${l.attributes.locale}: navn "${l.attributes.name}", undertittel "${l.attributes.subtitle}"`);
  }
}

async function tekster(v, fil) {
  const ny = JSON.parse(readFileSync(fil, 'utf8'));
  const tillatt = ['description', 'keywords', 'whatsNew', 'promotionalText', 'marketingUrl', 'supportUrl'];
  const attr = Object.fromEntries(Object.entries(ny).filter(([k]) => tillatt.includes(k)));
  const { ver, rad } = await lokalisering(v);
  if (!redigerbar(ver.attributes.appStoreState)) throw new Error(`Versjon ${v} er ${ver.attributes.appStoreState} og kan ikke redigeres`);
  for (const [k, val] of Object.entries(attr)) console.log(`${k}: ${(rad.attributes[k] ?? '') === val ? 'uendret' : `endres (${(rad.attributes[k] ?? '').length} -> ${val.length} tegn)`}`);
  if (attr.keywords && attr.keywords.length > 100) throw new Error('keywords er over 100 tegn');
  if (!SKRIV) return tørr('ingen tekster endret');
  await api('PATCH', `appStoreVersionLocalizations/${rad.id}`, { data: { type: 'appStoreVersionLocalizations', id: rad.id, attributes: attr } });
  console.log('tekster oppdatert');
}

async function appinfo(fil) {
  const ny = JSON.parse(readFileSync(fil, 'utf8'));
  const attr = Object.fromEntries(Object.entries(ny).filter(([k]) => ['name', 'subtitle'].includes(k)));
  const info = await les(`apps/${APP_ID}/appInfos`);
  const redigerbare = info.data.filter((i) => ['PREPARE_FOR_SUBMISSION', 'READY_FOR_REVIEW', 'WAITING_FOR_REVIEW', 'REJECTED'].includes(i.attributes.appStoreState));
  const i = redigerbare[0] ?? info.data[0];
  const il = (await les(`appInfos/${i.id}/appInfoLocalizations`)).data.find((x) => x.attributes.locale === LOCALE);
  if (!il) throw new Error('Fant ingen appinfo-lokalisering');
  console.log(`appinfo ${i.attributes.appStoreState}: navn "${il.attributes.name}" -> "${attr.name ?? il.attributes.name}", undertittel "${il.attributes.subtitle}" -> "${attr.subtitle ?? il.attributes.subtitle}"`);
  if (!SKRIV) return tørr('ingen appinfo endret');
  await api('PATCH', `appInfoLocalizations/${il.id}`, { data: { type: 'appInfoLocalizations', id: il.id, attributes: attr } });
  console.log('appinfo oppdatert');
}

async function skjermbilder(v, type, mappe) {
  const filer = readdirSync(mappe).filter((f) => /\.(png|jpe?g)$/i.test(f)).sort();
  if (!filer.length) throw new Error('Ingen bilder i ' + mappe);
  const { ver, rad } = await lokalisering(v);
  if (!redigerbar(ver.attributes.appStoreState)) throw new Error(`Versjon ${v} er ${ver.attributes.appStoreState} og kan ikke redigeres`);
  const sett = await les(`appStoreVersionLocalizations/${rad.id}/appScreenshotSets`);
  let s = sett.data.find((x) => x.attributes.screenshotDisplayType === type);
  console.log(`${filer.length} bilder til ${type}: ${filer.join(', ')}; eksisterende sett: ${s ? 'ja' : 'nei'}${flagg.has('--erstatt') ? ', eksisterende bilder erstattes' : ''}`);
  if (!SKRIV) return tørr('ingen skjermbilder lastet opp');
  if (!s) s = (await api('POST', 'appScreenshotSets', { data: { type: 'appScreenshotSets', attributes: { screenshotDisplayType: type }, relationships: { appStoreVersionLocalization: { data: { type: 'appStoreVersionLocalizations', id: rad.id } } } } })).data;
  if (flagg.has('--erstatt')) for (const g of (await les(`appScreenshotSets/${s.id}/appScreenshots`)).data) await api('DELETE', `appScreenshots/${g.id}`);
  const ider = [];
  for (const f of filer) {
    const data = readFileSync(join(mappe, f));
    const res = (await api('POST', 'appScreenshots', { data: { type: 'appScreenshots', attributes: { fileName: f, fileSize: data.length }, relationships: { appScreenshotSet: { data: { type: 'appScreenshotSets', id: s.id } } } } })).data;
    for (const op of res.attributes.uploadOperations) {
      const del = data.subarray(op.offset, op.offset + op.length);
      const r = await fetch(op.url, { method: op.method, headers: Object.fromEntries(op.requestHeaders.map((h) => [h.name, h.value])), body: del });
      if (!r.ok) throw new Error(`Opplasting av ${f} feilet: HTTP ${r.status}`);
    }
    await api('PATCH', `appScreenshots/${res.id}`, { data: { type: 'appScreenshots', id: res.id, attributes: { uploaded: true, sourceFileChecksum: createHash('md5').update(data).digest('hex') } } });
    ider.push(res.id);
    console.log(`lastet opp ${f} (${(statSync(join(mappe, f)).size / 1024).toFixed(0)} kB)`);
  }
  await api('PATCH', `appScreenshotSets/${s.id}/relationships/appScreenshots`, { data: ider.map((id) => ({ type: 'appScreenshots', id })) });
  console.log('rekkefølge satt etter filnavn');
}

async function bygg(v, nr) {
  const ver = await versjon(v);
  if (!redigerbar(ver.attributes.appStoreState)) throw new Error(`Versjon ${v} er ${ver.attributes.appStoreState} og kan ikke endres`);
  const b = await les(`builds?filter[app]=${APP_ID}&filter[version]=${encodeURIComponent(nr)}&filter[preReleaseVersion.version]=${encodeURIComponent(v)}&limit=5`);
  const x = b.data[0];
  if (!x) throw new Error(`Fant ikke bygg ${nr} for versjon ${v}`);
  console.log(`bygg ${nr} (${x.attributes.processingState}) til versjon ${v}`);
  if (x.attributes.processingState !== 'VALID') throw new Error('Bygget er ikke ferdig behandlet');
  if (!SKRIV) return tørr('bygg ikke valgt');
  await api('PATCH', `appStoreVersions/${ver.id}/relationships/build`, { data: { type: 'builds', id: x.id } });
  console.log('bygg valgt');
}

async function nyVersjon(v) {
  const eks = await les(`apps/${APP_ID}/appStoreVersions?filter[versionString]=${encodeURIComponent(v)}`);
  if (eks.data.length) { console.log(`versjon ${v} finnes allerede (${eks.data[0].attributes.appStoreState})`); return; }
  console.log(`lager versjon ${v} (iOS, manuell utgivelse)`);
  if (!SKRIV) return tørr('versjon ikke laget');
  await api('POST', 'appStoreVersions', { data: { type: 'appStoreVersions', attributes: { platform: 'IOS', versionString: v, releaseType: 'MANUAL' }, relationships: { app: { data: { type: 'apps', id: APP_ID } } } } });
  console.log('versjon laget');
}

async function slettSett(v, type) {
  const { ver, rad } = await lokalisering(v);
  if (!redigerbar(ver.attributes.appStoreState)) throw new Error(`Versjon ${v} er ${ver.attributes.appStoreState} og kan ikke redigeres`);
  const sett = await les(`appStoreVersionLocalizations/${rad.id}/appScreenshotSets`);
  const s = sett.data.find((x) => x.attributes.screenshotDisplayType === type);
  if (!s) throw new Error(`Fant ikke skjermbildesettet ${type} på versjon ${v}`);
  for (const g of (await les(`appScreenshotSets/${s.id}/appScreenshots`)).data) { console.log('sletter ' + g.attributes.fileName); if (SKRIV) await api('DELETE', `appScreenshots/${g.id}`); }
  if (!SKRIV) return tørr('ingenting slettet');
  await api('DELETE', `appScreenshotSets/${s.id}`);
  console.log(`settet ${type} er slettet fra versjon ${v}`);
}

const [kommando, ...rest] = args;
const tabell = { status: () => status(), hent: () => hent(rest[0]), tekster: () => tekster(rest[0], rest[1]), appinfo: () => appinfo(rest[0]), 'slett-skjermbildesett': () => slettSett(rest[0], rest[1]), skjermbilder: () => skjermbilder(rest[0], rest[1], rest[2]), bygg: () => bygg(rest[0], rest[1]), 'ny-versjon': () => nyVersjon(rest[0]) };
if (!tabell[kommando || 'status']) { console.error('Ukjent kommando: ' + kommando); process.exit(1); }
try { await tabell[kommando || 'status'](); } catch (e) { console.error('FEIL: ' + e.message.replace(/Bearer [\w.-]+/g, 'Bearer ***')); process.exit(1); }
