import { SNØ } from './snø';
import { SKIPARK, SONER } from './skipark';
import { DEKKE, GRENSER, LAG, RUBB } from './stabel';
import { SKOG_DEMP, SOL_KALD, UTSTRÅLING } from './tur';
import { SKARPHET } from './underlag';

/**
 * Terskler som kan justeres uten nytt bygg: tabellen `regel` i Neon har én rad per gruppe (id = navnet under, verdier = JSON).
 * Bare tall (og tallpar i listen skyTak) som finnes fra før overstyres; ukjente nøkler og feil typer ignoreres.
 * Appen leser tabellen ved oppstart og bruker innebygde verdier hvis det ikke går. Logikk (nye regler) krever fortsatt ny kode (OTA eller bygg).
 */
export const REGEL_GRUPPER: Record<string, Record<string, unknown>> = { SNØ, SKIPARK, SONER, LAG, DEKKE, RUBB, SKOG_DEMP, SOL_KALD, UTSTRÅLING, SKARPHET, GRENSER };

const standard: Record<string, string> = Object.fromEntries(Object.entries(REGEL_GRUPPER).map(([k, v]) => [k, JSON.stringify(v)]));

/** De innebygde verdiene (for å lage seed-SQL og for å vise hva som er endret). */
export const standardRegler = () => Object.fromEntries(Object.entries(standard).map(([k, v]) => [k, JSON.parse(v)])) as Record<string, Record<string, unknown>>;

const erTall = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
function flett(mål: Record<string, unknown>, ny: unknown): number {
  if (!ny || typeof ny !== 'object' || Array.isArray(ny)) return 0;
  let antall = 0;
  for (const [k, v] of Object.entries(ny as Record<string, unknown>)) {
    const gammel = mål[k];
    if (erTall(gammel) && erTall(v)) { if (gammel !== v) { mål[k] = v; antall++; } }
    else if (Array.isArray(gammel) && Array.isArray(v) && v.length === gammel.length && v.every((r, i) => Array.isArray(r) && r.length === (gammel[i] as unknown[]).length && r.every(erTall))) {
      if (JSON.stringify(gammel) !== JSON.stringify(v)) { mål[k] = v; antall++; }
    }
  }
  return antall;
}

/** Legger inn verdier fra Neon (rader {id, verdier}). Returnerer antall endrede verdier. Rader som mangler eller er ugyldige hoppes over. */
export function brukRegler(rader: { id: string; verdier: unknown }[]): number {
  let n = 0;
  for (const r of rader) {
    const g = REGEL_GRUPPER[r.id];
    if (g) n += flett(g, r.verdier);
  }
  return n;
}
