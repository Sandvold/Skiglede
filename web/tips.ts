// Smøretips for ett område, brukt både av den daglige jobben (Node) og senere av nettsidene i nettleseren.
// Bruker samme motor som appen. Ingen avhengigheter til React/Expo.
import { analyserSnø, byggSmøring, lagSeksjoner, planTur, SWIX, type Vær } from '../src/engine';
import { innstråling } from '../src/engine/sol';
import { osloDato, osloTs } from '../src/data/tid';

type Punkt = [number, number, number, number, number];
export type VærRad = (string | number)[];
export type MetRad = [string, number, number, number, number, number];
export type TipsInn = { vær: VærRad[]; met: MetRad[]; punkter: Punkt[]; terreng?: unknown[]; refH: number; lat: number; lon: number; nå?: number };
export type Tips = { type: string; produkt: string | null; antall: string | null; snø: string; tMin: number; tMaks: number; sludd: boolean; advarsler: string[]; startTs: number; dato: string };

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
  return { type: st.type, produkt: dagens?.produkt ?? null, antall: dagens?.antall ?? null, snø: snø.type, tMin: Math.min(...t), tMaks: Math.max(...t), sludd: !!tur.sludd, advarsler: st.advarsler.slice(0, 2), startTs, dato };
}
