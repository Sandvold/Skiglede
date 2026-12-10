// Skriver Swix-tabellene fra regelmotoren som JSON (brukes av bygg_seo_sider.py til smøreguidene). Bruk: npx tsx scripts/dump_swix.ts > scripts/swix_tabell.json
import { HARDVOKS, V_LINJE, BINDER, KLISTER, KLISTER_ANDRE, GLIDER, BASEKLISTER } from '../src/engine/tabeller';
const f = (p: any) => ({ navn: p.navn, farge: p.farge, hex: p.hex, omr: p.omr, merknad: p.merknad ?? null });
console.log(JSON.stringify({ hardvoks: HARDVOKS.map(f), v: V_LINJE.map(f), binder: BINDER.map(f), klister: [...KLISTER, ...KLISTER_ANDRE].map(f), glider: GLIDER.map(f), baseklister: f(BASEKLISTER) }, null, 1));
