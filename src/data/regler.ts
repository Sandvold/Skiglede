import { useSyncExternalStore } from 'react';
import { brukRegler } from '@/engine';
import { lesAnonymt } from '@/data/neon';

// Justerbare terskler fra tabellen `regel` i Neon (se src/engine/regler.ts). Siste hentede sett lagres lokalt på web, så første visning
// allerede bruker dem. På mobil (ingen localStorage) hentes de ved hver oppstart, og visningen tegnes på nytt én gang hvis noe er endret.
const NØKKEL = 'skiglede.regler';
let versjon = 0;
const lyttere = new Set<() => void>();
type Rader = { id: string; verdier: unknown }[];

function fraLager(): Rader | null {
  try {
    const t = globalThis.localStorage?.getItem(NØKKEL);
    return t ? (JSON.parse(t) as Rader) : null;
  } catch {
    return null;
  }
}
try {
  const r = fraLager();
  if (r) brukRegler(r);
} catch {
  // ugyldig lagret sett: bruk innebygde verdier
}

let startet = false;
/** Henter reglene én gang per oppstart. Feil ignoreres: appen bruker da innebygde (eller sist lagrede) verdier. */
export function hentRegler() {
  if (startet) return;
  startet = true;
  lesAnonymt<{ id: string; verdier: unknown }>('regel?select=id,verdier')
    .then((rader) => {
      if (!rader.length) return;
      try { globalThis.localStorage?.setItem(NØKKEL, JSON.stringify(rader)); } catch { /* lagring blokkert */ }
      if (brukRegler(rader) > 0) {
        versjon++;
        lyttere.forEach((l) => l());
      }
    })
    .catch(() => {});
}

/** Endres når nye regler er tatt i bruk etter oppstart: brukes som key på rotvisningen så alt regnes på nytt. */
export const useReglerVersjon = () =>
  useSyncExternalStore((l) => { lyttere.add(l); return () => lyttere.delete(l); }, () => versjon, () => 0);
