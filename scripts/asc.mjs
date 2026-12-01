// App Store Connect API (skrivebeskyttet i denne versjonen). Bruk: node scripts/asc.mjs status
// Nøkkelen kommer fra miljøvariabelen ASC_KEY_P8 (GitHub-hemmelighet). Skrives aldri ut.
import { createPrivateKey, sign } from 'node:crypto';

const KEY_ID = process.env.ASC_KEY_ID || 'Z23J4V7RFV';
const ISSUER = process.env.ASC_ISSUER_ID || 'c6267f3a-8a40-44e6-bf5e-7255d770f4eb';
const APP_ID = process.env.ASC_APP_ID || '6837495352';
const pem = (process.env.ASC_KEY_P8 || '').replace(/\\n/g, '\n').trim();
if (!pem) { console.error('ASC_KEY_P8 mangler: legg den inn som hemmelighet i GitHub (Settings > Secrets and variables > Actions).'); process.exit(2); }

const b64 = (b) => Buffer.from(b).toString('base64url');
function token() {
  const nå = Math.floor(Date.now() / 1000);
  const inn = `${b64(JSON.stringify({ alg: 'ES256', kid: KEY_ID, typ: 'JWT' }))}.${b64(JSON.stringify({ iss: ISSUER, iat: nå, exp: nå + 600, aud: 'appstoreconnect-v1' }))}`;
  const sig = sign('sha256', Buffer.from(inn), { key: createPrivateKey(pem), dsaEncoding: 'ieee-p1363' });
  return `${inn}.${b64(sig)}`;
}
async function api(sti) {
  const r = await fetch(`https://api.appstoreconnect.apple.com/v1/${sti}`, { headers: { Authorization: `Bearer ${token()}` } });
  const t = await r.text();
  if (!r.ok) throw new Error(`HTTP ${r.status}: ${t.slice(0, 400)}`);
  return JSON.parse(t);
}

const kommando = process.argv[2] || 'status';
if (kommando === 'status') {
  const v = await api(`apps/${APP_ID}/appStoreVersions?limit=10`);
  for (const x of v.data) console.log(`versjon ${x.attributes.versionString}: ${x.attributes.appStoreState} (${x.attributes.platform}), opprettet ${x.attributes.createdDate}`);
  const b = await api(`builds?filter[app]=${APP_ID}&sort=-uploadedDate&limit=5`);
  for (const x of b.data) console.log(`bygg ${x.attributes.version} lastet opp ${x.attributes.uploadedDate}, ${x.attributes.processingState}`);
} else {
  console.error('Ukjent kommando: ' + kommando); process.exit(1);
}
