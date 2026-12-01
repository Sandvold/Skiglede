import { useCallback, useEffect, useState } from 'react';

import { feilTekst } from '@/data/feil';
import { lesLokal, skrivFraKonto, useLagret } from '@/data/lagring';
import { neon, rpcAnonymtSvar } from '@/data/neon';

/** Vurdering av feste: −2 veldig bakglatt (for kald smøring) … 0 god … +2 mye klabb (for varm, eller klister på tørr snø). */
export const GREP_VALG = [
  { v: -2, tekst: 'Veldig bakglatt', hint: 'for kald smøring' },
  { v: -1, tekst: 'Litt bakglatt', hint: '' },
  { v: 0, tekst: 'God', hint: '' },
  { v: 1, tekst: 'Litt klabete', hint: '' },
  { v: 2, tekst: 'Mye klabb', hint: 'for varm, eller klister på tørr snø' },
] as const;
/** Vurdering av glid: −1 tregt, 0 OK, +1 fort. */
export const GLID_VALG = [
  { v: -1, tekst: 'Tregt' },
  { v: 0, tekst: 'OK' },
  { v: 1, tekst: 'Fort' },
] as const;
export const grepTekst = (v: number | null) => GREP_VALG.find((g) => g.v === v)?.tekst ?? '–';
export const glidTekst = (v: number | null) => GLID_VALG.find((g) => g.v === v)?.tekst ?? '–';

export type Logg = {
  id: string;
  tid: string;
  omrade: string | null;
  loype_id: string | null;
  loype_navn: string | null;
  stil: string | null;
  ski_navn: string | null;
  produkter: { rolle: string; produkt: string }[] | null;
  /** Det modellen mente da: snøtemperatur (snitt, min, maks), skarphet, snøtype, sludd, anbefalt. */
  modell: Record<string, unknown> | null;
  grep: number | null;
  glid: number | null;
  snotemp_malt: number | null;
  lufttemp_malt: number | null;
  kommentar: string | null;
};
export type NyLogg = Omit<Logg, 'id' | 'tid'>;

/** Føringer uten innlogging: lagres lokalt (på web) og sendes anonymt med en tilfeldig enhets-ID. På mobil ligger de bare i minnet til appen lukkes. */
export const NØKKEL_LOGG_LOKAL = 'skiglede.logg.lokal';
const NØKKEL_ENHET = 'skiglede.enhet';
export function enhetId(): string {
  let id = lesLokal(NØKKEL_ENHET);
  if (!id || id.length < 16) {
    id = `e${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}${Math.random().toString(36).slice(2, 12)}`;
    skrivFraKonto(NØKKEL_ENHET, id);
  }
  return id;
}
const lesLokalListe = (): Logg[] => { try { return JSON.parse(lesLokal(NØKKEL_LOGG_LOKAL) || '[]') as Logg[]; } catch { return []; } };

export async function lagreLogg(rad: NyLogg, innlogget = true): Promise<string | null> {
  if (innlogget) {
    const { error } = await neon().from('smoring_logg').insert(rad);
    return error ? feilTekst(error) : null;
  }
  const lokal: Logg = { ...rad, id: `lokal-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`, tid: new Date().toISOString() };
  skrivFraKonto(NØKKEL_LOGG_LOKAL, JSON.stringify([lokal, ...lesLokalListe()].slice(0, 200)));
  try {
    await rpcAnonymtSvar('logg_anonym', { p_enhet: enhetId(), p_rad: rad });
    return null;
  } catch (e) {
    const t = e instanceof Error ? e.message : String(e);
    return /for mange/.test(t) ? 'Du har logget mange ganger i dag. Prøv igjen i morgen.' : 'Lagret hos deg, men kunne ikke sendes nå. Sjekk nettet og prøv igjen.';
  }
}

let hevet = false;
/** Etter innlogging: flytter anonyme føringer fra denne enheten til kontoen, og tømmer den lokale listen. */
export async function hevAnonymeLogger(): Promise<void> {
  if (hevet || !lesLokal(NØKKEL_ENHET)) return;
  hevet = true;
  try {
    const { error } = await neon().rpc('hev_logg', { p_enhet: enhetId() });
    if (error) hevet = false;
    else skrivFraKonto(NØKKEL_LOGG_LOKAL, '[]');
  } catch {
    hevet = false;
  }
}

export function useLoggliste(på: boolean) {
  const [lokal, setLokal] = useLagret<Logg[]>(NØKKEL_LOGG_LOKAL, []);
  const [liste, setListe] = useState<Logg[] | null>(null);
  const [feil, setFeil] = useState('');
  const last = useCallback(async () => {
    await hevAnonymeLogger();
    const { data, error } = await neon().from('smoring_logg').select('*').order('tid', { ascending: false }).limit(200);
    if (error) setFeil(feilTekst(error));
    else { setFeil(''); setListe((data ?? []) as Logg[]); }
  }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- henter loggen fra databasen når den slås på
  useEffect(() => { if (på) void last(); }, [på, last]);
  const slett = useCallback(async (id: string) => {
    if (id.startsWith('lokal-')) { setLokal(lokal.filter((l) => l.id !== id)); return; }
    const { error } = await neon().from('smoring_logg').delete().eq('id', id);
    if (error) setFeil(`Kunne ikke slette: ${feilTekst(error)}`);
    void last();
  }, [last, lokal, setLokal]);
  if (!på) return { liste: lokal, feil: '', last, slett };
  return { liste, feil, last, slett };
}
