// Regner ut sist kjente snøstatus (ny/omdannet + skarphet) per område fra værhistorikken i `vaer`, og lagrer den i `snostatus`.
// Statusen huskes mellom kjøringene (skorpa varer til det snør igjen), så den kan bygge videre på forrige status. Alle brukere får da samme vurdering.
// Kjøres av GitHub Actions rett etter værjobben. Krever DATABASE_URL (rollen vaer_skriver) og pakken pg (npm i --no-save pg).
// @ts-ignore pg installeres bare i arbeidsflyten (npm i --no-save pg)
import pg from 'pg';
import { analyserSnø, brukRegler, type Vær } from '../src/engine';

async function main() {
  const db = new pg.Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
  await db.connect();
  try {
    try { brukRegler((await db.query('select id, verdier from public.regel')).rows); } catch { /* innebygde terskler */ }
    const forrige = new Map<string, { type: 'ny' | 'omdannet'; skarphet: number; ts: number }>();
    for (const r of (await db.query('select omrade, type, skarphet, ts from public.snostatus')).rows) forrige.set(r.omrade, { type: r.type, skarphet: r.skarphet, ts: new Date(r.ts).getTime() });
    const rader = (await db.query('select omrade, timer from public.vaer')).rows as { omrade: string; timer: (string | number)[][] }[];
    const nå = Date.now();
    let skrevet = 0, hoppet = 0;
    for (const v of rader) {
      const timer: Vær[] = (v.timer ?? []).map((r) => ({ ts: Date.parse(r[0] as string), temp: r[1] as number, nedbor: r[2] as number, rh: r[3] as number, vind: r[4] as number, sw: r[5] as number })).filter((t) => Number.isFinite(t.ts) && t.ts <= nå);
      const siste = timer.length ? timer[timer.length - 1].ts : 0;
      if (timer.length < 24 * 3 || nå - siste > 12 * 3600_000) { hoppet++; continue; } // for lite eller for gammelt vær: behold forrige status
      const s = analyserSnø(timer, nå, forrige.get(v.omrade) ?? null).status;
      await db.query(
        'insert into public.snostatus (omrade, type, skarphet, ts, oppdatert) values ($1, $2, $3, to_timestamp($4 / 1000.0), now()) on conflict (omrade) do update set type = excluded.type, skarphet = excluded.skarphet, ts = excluded.ts, oppdatert = now()',
        [v.omrade, s.type, Math.round(s.skarphet * 10) / 10, s.ts],
      );
      skrevet++;
    }
    console.log(`snøstatus skrevet for ${skrevet} områder, hoppet over ${hoppet}`);
  } finally {
    await db.end();
  }
}
main().catch((e) => { console.error(e); process.exit(1); });
