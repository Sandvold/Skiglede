// Smøretips for ett område, brukt både av den daglige jobben (Node) og senere av nettsidene i nettleseren.
// Bruker samme motor som appen. Ingen avhengigheter til React/Expo.
import { analyserSnø, byggSmøring, lagSeksjoner, planTur, SWIX, type Vær } from '../src/engine';
import { HARDVOKS, V_LINJE, KLISTER, KLISTER_ANDRE, GLIDER } from '../src/engine/tabeller';
import { innstråling } from '../src/engine/sol';
import { osloDato, osloTs } from '../src/data/tid';

type Punkt = [number, number, number, number, number];
export type VærRad = (string | number)[];
export type MetRad = [string, number, number, number, number, number];
export type TipsInn = { vær: VærRad[]; met: MetRad[]; punkter: Punkt[]; terreng?: unknown[]; refH: number; lat: number; lon: number; nå?: number };
export type Tips = { type: string; produkt: string | null; antall: string | null; snø: string; tMin: number; tMaks: number; sludd: boolean; advarsler: string[]; startTs: number; dato: string; hvorfor?: string[] };

export function beregnTips(inn: TipsInn): Tips | null {
  const nå = inn.nå ?? Date.now();
  const hist: Vær[] = inn.vær.map((r) => ({ ts: Date.parse(r[0] as string), temp: r[1] as number, nedbor: r[2] as number, rh: r[3] as number, vind: r[4] as number, sw: r[5] as number }));
  if (!hist.length || inn.punkter.length < 2) return null;
  const sist = hist[hist.length - 1].ts;
  if (nå - sist > 3 * 86400_000) return null; // gammel værhistorikk: ikke gi tips
  const prog: Vær[] = inn.met.map(([t, temp, nedbor, rh, vind, sky]) => {
    const ts = Date.parse(t);
    return { ts, temp, nedbor, rh, vind, sw: innstråling(ts, sky, inn.lat, inn.lon), sky: Math.min(1, Math.max(0, sky / 100)) };
  });
  const alle = [...hist, ...prog.filter((t) => t.ts > sist)];
  const dato = osloDato(0);
  const startTs = osloTs(dato, 10);
  if (alle[alle.length - 1].ts < startTs + 3 * 3600_000) return null; // prognosen rekker ikke fram til turen
  const snø = analyserSnø(alle.filter((t) => t.ts <= nå), nå, null);
  const seksjoner = lagSeksjoner(inn.punkter);
  const vindu = alle.filter((t) => t.ts >= startTs - 24 * 3600_000 && t.ts <= startTs + 12 * 3600_000);
  const tur = planTur({ seksjoner, timer: vindu.length ? vindu : alle, startTs, tempoKmt: 7, refH: inn.refH, terreng: inn.terreng as never, sted: { lat: inn.lat, lon: inn.lon }, snøType: snø.type });
  const st = byggSmøring('klassisk', tur, snø, seksjoner, false, SWIX);
  const dagens = st.lag.find((l) => ['Dagens voks', 'Dagens klister', 'Glider', 'Festesone'].includes(l.rolle));
  const t = tur.seksjoner.map((s) => s.tEff);
  const tMin = Math.min(...t), tMaks = Math.max(...t);
  const lufta = tur.seksjoner.map((s) => s.tLuft);
  const hvorfor = lagHvorfor({ type: st.type, produkt: dagens?.produkt ?? null, snø: snø.type, skarphet: snø.skarphet, snøfall48: snø.snøfall48, regn7: snø.regn7, snitt7: snø.snittTemp7, tMin, tMaks, lMin: Math.min(...lufta), lMaks: Math.max(...lufta), skygge: tur.skyggeIgnorert ? 0 : tur.skyggeAndel, sludd: !!tur.sludd });
  return { type: st.type, produkt: dagens?.produkt ?? null, antall: dagens?.antall ?? null, snø: snø.type, tMin, tMaks, sludd: !!tur.sludd, advarsler: st.advarsler.slice(0, 2), startTs, dato, hvorfor };
}

const tt = (x: number, d = 0) => (Math.abs(x) < 0.05 ? '0' : x.toFixed(d).replace('.', ',').replace('-', '−'));
const alleProdukter = [...HARDVOKS, ...V_LINJE, ...KLISTER, ...KLISTER_ANDRE, ...GLIDER];

/** Begrunnelsen for dagens tips, på vanlig norsk. Bygges av tallene motoren allerede har, og brukes både av den daglige jobben og av nettleseren. */
function lagHvorfor(i: { type: string; produkt: string | null; snø: string; skarphet: number; snøfall48: number; regn7: number; snitt7: number; tMin: number; tMaks: number; lMin: number; lMaks: number; skygge: number; sludd: boolean }): string[] {
  const h: string[] = [];
  if (i.snø === 'ny') {
    h.push(`Snøen regnes som nysnø eller finkornet snø: det er ingen tegn til omdanning de siste to ukene (skarphetsindeks ${Math.round(i.skarphet)} av 100).` + (i.snøfall48 >= 1 ? ` Det har kommet omtrent ${tt(i.snøfall48)} mm nysnø de siste 48 timene.` : ''));
  } else {
    h.push(`Snøen regnes som omdannet${i.skarphet >= 50 ? ' og skarp' : ''} etter tine- og frysperioder (skarphetsindeks ${Math.round(i.skarphet)} av 100). Snittemperaturen siste 7 døgn er ${tt(i.snitt7)} °C` + (i.regn7 >= 1 ? ` og det har kommet ${tt(i.regn7)} mm regn.` : '.'));
  }
  h.push(`Snøtemperaturen på turen regnes ut til ${tt(i.tMin)} til ${tt(i.tMaks)} °C` + (Math.abs(i.lMin - i.tMin) >= 0.5 || Math.abs(i.lMaks - i.tMaks) >= 0.5 ? ` (lufttemperaturen er ${tt(i.lMin)} til ${tt(i.lMaks)} °C)` : '') + ', blant annet justert for høyde, sol, skog og utstråling på kalde netter.');
  const p = i.produkt ? alleProdukter.find((x) => x.navn === i.produkt) : undefined;
  if (p) h.push(`${p.navn} (${p.farge}) er Swix' produkt for ${tt(p.omr[0])} til ${tt(p.omr[1])} °C snøtemperatur.`);
  if (i.type === 'klister') h.push(i.snø === 'omdannet' && i.skarphet >= 50 ? 'Det blir klister fordi snøen er omdannet og skarp.' : 'Det blir klister fordi den varmeste delen av turen ligger rundt eller over null.');
  else if (i.type === 'hardvoks') h.push((i.snø === 'omdannet' ? 'Det blir hardvoks fordi snøen ikke er skarp nok til klister, og den varmeste delen av turen ligger under omtrent +0,5 °C.' : 'Det blir hardvoks fordi snøen er ny eller finkornet, og den varmeste delen av turen ligger under omtrent +0,5 °C.'));
  if (i.skygge >= 0.1) h.push(`Omtrent ${Math.round(i.skygge * 100)} % av løypa ligger i terrengskygge, og der holder snøen seg kaldere.`);
  if (i.sludd) h.push('Det er nedbør rundt null grader på turen (sludd), som gjør føret vanskeligere å smøre for.');
  return h;
}
