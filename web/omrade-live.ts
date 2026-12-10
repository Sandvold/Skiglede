// Dynamisk «Smøring i dag» på områdesidene: henter vær, løype og prognose i nettleseren og bruker samme motor som appen.
// Bygges til omrade-live.js (esbuild). Hvis noe feiler, blir det statiske daglige tipset stående.
import { beregnTips, type Tips } from './tips';
import { brukRegler } from '../src/engine';

const BASE = 'https://ep-wandering-breeze-b90blxb5';
const AUTH = `${BASE}.neonauth.c-7.eu-central-1.aws.neon.tech/neondb/auth/token/anonymous`;
const API = `${BASE}.apirest.c-7.eu-central-1.aws.neon.tech/neondb/rest/v1`;

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] as string));
const gj = async (u: string, h: Record<string, string> = {}) => {
  const r = await fetch(u, { headers: { Accept: 'application/json', ...h } });
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
};

const hv = (t: Tips) => (t.hvorfor?.length ? `<h3>Hvorfor?</h3><ul>${t.hvorfor.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : '');

function visning(t: Tips, loype: string): string {
  const nm = ({ hardvoks: 'hardvoks', klister: 'klister', glider: 'glider', felle: 'felleski', rubb: 'rubbski' } as Record<string, string>)[t.type] ?? t.type;
  const [y, m, d] = t.dato.split('-');
  const dato = `${+d}.${+m}.${y}`;
  const temp = `${Math.round(t.tMin)} til ${Math.round(t.tMaks)} °C`.replace('.', ',');
  const adv = t.advarsler.map((a) => `<li>${esc(a)}</li>`).join('');
  if (t.tMin > 1) {
    return `<h2>Smøring i dag (${dato})</h2><p><strong>Mildvær:</strong> temperaturen på turen ligger rundt ${temp}. Snøen er trolig våt, tung eller delvis borte, så sjekk føret før du drar. Ligger det snø, passer klister best for festet. Åpne Skiglede for din løype, dag og stil.</p>`;
  }
  const prod = t.produkt ? ` (${esc(t.produkt)}${t.antall ? ', ' + esc(t.antall) : ''})` : '';
  const snø = t.snø === 'ny' ? 'nysnø' : 'omdannet snø';
  return `<h2>Smøring i dag (${dato})</h2><p><strong>${esc(nm.charAt(0).toUpperCase() + nm.slice(1))}${prod}</strong> for klassisk, tur kl. 10 på ${esc(loype)}. Snøen regnes som ${snø}, og temperaturen på turen ligger rundt ${temp}.</p>${adv ? `<ul>${adv}</ul>` : ''}${hv(t)}<p style="font-size:14px">Beregnet nå av Skiglede fra værdata fra Meteorologisk institutt. Åpne appen for din egen løype, dag og stil.</p>`;
}

async function kjør() {
  const el = document.getElementById('idag');
  if (!el) return;
  const id = el.dataset.id as string, lat = +(el.dataset.lat as string), lon = +(el.dataset.lon as string), h = +(el.dataset.h || 0);
  const tok = (await gj(AUTH)).token as string;
  const auth = { Authorization: `Bearer ${tok}` };
  const q = encodeURIComponent(id);
  try { brukRegler(await gj(`${API}/regel?select=id,verdier`, auth)); } catch { /* innebygde terskler */ }
  const [v, l, m] = await Promise.all([
    gj(`${API}/vaer?select=referansehoyde_m,timer&omrade=eq.${q}`, auth),
    gj(`${API}/loype?select=navn,data&omrade=eq.${q}&variant_av=is.null&order=lengde_m.desc&limit=1`, auth),
    gj(`https://api.met.no/weatherapi/locationforecast/2.0/complete?lat=${lat.toFixed(2)}&lon=${lon.toFixed(2)}&altitude=${Math.round(h)}`),
  ]);
  if (!v[0] || !l[0]?.data?.punkter) return;
  const met: [string, number, number, number, number, number][] = [];
  for (const t of m.properties.timeseries) {
    const n1 = t.data.next_1_hours;
    if (!n1) continue;
    const i = t.data.instant.details;
    met.push([t.time, i.air_temperature, n1.details.precipitation_amount ?? 0, (i.relative_humidity ?? 0) / 100, i.wind_speed ?? 0, i.cloud_area_fraction ?? 0]);
  }
  const r = beregnTips({ vær: v[0].timer, met, punkter: l[0].data.punkter, terreng: l[0].data.terreng, refH: v[0].referansehoyde_m ?? h, lat, lon });
  if (r) el.innerHTML = visning(r, l[0].navn);
}
kjør().catch(() => {});
