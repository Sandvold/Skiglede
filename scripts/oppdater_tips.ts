// Regner ut dagens smøretips (klassisk, tur, kl. 10) for hvert område og skriver tips.json. Kjøres daglig av GitHub Actions.
// Bruk: npx tsx scripts/oppdater_tips.ts <ut.json>
import { writeFileSync } from 'node:fs';
import { beregnTips, type Tips } from '../web/tips';
import { brukRegler } from '../src/engine';

const BASE = 'https://ep-wandering-breeze-b90blxb5';
const AUTH = `${BASE}.neonauth.c-7.eu-central-1.aws.neon.tech/neondb/auth/token/anonymous`;
const API = `${BASE}.apirest.c-7.eu-central-1.aws.neon.tech/neondb/rest/v1`;
const UA = 'Skiglede/1.0 github.com/Sandvold/Skiglede';

async function json(url: string, h: Record<string, string> = {}) {
  for (let n = 0; n < 3; n++) {
    try {
      const r = await fetch(url, { headers: { Accept: 'application/json', Origin: 'https://sandvold.github.io', 'User-Agent': UA, ...h } });
      if (r.ok) return await r.json();
      if (r.status < 500 && r.status !== 429) throw new Error(`${r.status} ${url}`);
    } catch (e) { if (n === 2) throw e; }
    await new Promise((s) => setTimeout(s, 1500 * (n + 1)));
  }
  throw new Error('feilet: ' + url);
}

async function main() {
  const ut = process.argv[2] ?? 'tips.json';
  const tok = (await json(AUTH)).token as string;
  const auth = { Authorization: `Bearer ${tok}` };
  try { brukRegler(await json(`${API}/regel?select=id,verdier`, auth)); } catch { /* innebygde terskler */ }
  const omr = (await json(`${API}/omrade?select=id,navn,lat,lon,ref_hoyde_m,vaer&vaer=is.true&limit=2000`, auth)) as { id: string; navn: string; lat: number; lon: number; ref_hoyde_m: number }[];
  const tips: Record<string, Tips> = {};
  let hoppet = 0;
  const kun = process.env.KUN?.split(',');
  const kø = omr.filter((o) => !kun || kun.includes(o.id));
  const jobb = async () => {
    for (let o = kø.shift(); o; o = kø.shift()) {
      try {
        const v = (await json(`${API}/vaer?select=referansehoyde_m,timer&omrade=eq.${encodeURIComponent(o.id)}`, auth))[0];
        const l = (await json(`${API}/loype?select=id,navn,lengde_m,data&omrade=eq.${encodeURIComponent(o.id)}&variant_av=is.null&order=lengde_m.desc&limit=1`, auth))[0];
        if (!v || !l?.data?.punkter) { hoppet++; continue; }
        const lat = Math.round(o.lat * 100) / 100, lon = Math.round(o.lon * 100) / 100;
        const m = await json(`https://api.met.no/weatherapi/locationforecast/2.0/complete?lat=${lat}&lon=${lon}&altitude=${Math.round(o.ref_hoyde_m || 0)}`);
        const met = [] as [string, number, number, number, number, number][];
        for (const t of m.properties.timeseries) {
          const n1 = t.data.next_1_hours;
          if (!n1) continue;
          const i = t.data.instant.details;
          met.push([t.time, i.air_temperature, n1.details.precipitation_amount ?? 0, (i.relative_humidity ?? 0) / 100, i.wind_speed ?? 0, i.cloud_area_fraction ?? 0]);
        }
        const r = beregnTips({ vær: v.timer, met, punkter: l.data.punkter, terreng: l.data.terreng, refH: v.referansehoyde_m ?? o.ref_hoyde_m, lat: o.lat, lon: o.lon });
        if (r) tips[o.id] = { ...r, loype: l.navn } as Tips; else hoppet++;
      } catch (e) {
        hoppet++;
        console.error('hoppet over', o.id, String((e as Error).message ?? e).slice(0, 120));
      }
      await new Promise((s) => setTimeout(s, 150));
    }
  };
  await Promise.all(Array.from({ length: 6 }, jobb));
  writeFileSync(ut, JSON.stringify({ laget: Date.now(), tips }));
  console.log(`tips for ${Object.keys(tips).length} områder, hoppet over ${hoppet}`);
}
main().catch((e) => { console.error(e); process.exit(1); });
