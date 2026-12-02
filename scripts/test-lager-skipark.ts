// Kjøres med: npx --yes tsx scripts/test-lager-skipark.ts  (feiler med exit 1 hvis en sjekk ikke stemmer)
import trails from '../src/data/trails.json';
import { byggRute, tilhørende } from '../src/data/rute';
import { vektetPersentil } from '../src/engine/tur';
import { terrengFaktor } from '../src/engine/terreng';
import type { SnøAnalyse } from '../src/engine/typer';
import { analyserSnø, byggAlternativer, byggSmøring, forenklet, glideFor, lagSeksjoner, planTur, vurderPåfylling, type Punkt, type Smøring, type Stabel, type Vær } from '../src/engine';

let feil = 0;
const sjekk = (navn: string, faktisk: unknown, forventet: unknown) => {
  const ok = JSON.stringify(faktisk) === JSON.stringify(forventet);
  if (!ok) feil++;
  console.log(ok ? 'OK  ' : 'FEIL', navn, ok ? '' : `faktisk ${JSON.stringify(faktisk)} forventet ${JSON.stringify(forventet)}`);
};

// Glider: kaldeste av de som passer
for (const [t, h] of [[-20, 'HS5'], [-14, 'HS5'], [-9, 'HS6'], [-5, 'HS7'], [-3, 'HS7'], [-1, 'HS8'], [0, 'HS8'], [2, 'HS8'], [5, 'HS10'], [12, 'HS10']] as const) sjekk(`glideFor(${t})`, glideFor(t).navn, h);

const stabel = (type: Stabel['type'], lag: [string, string][]): Stabel => ({ type, lag: lag.map(([rolle, produkt]) => ({ rolle, produkt, antall: '1' })), begrunnelse: [], advarsler: [] });
const smør = (type: Smøring['type'], lag: [string, string][], turer = 1, dagerSiden = 1): Smøring => ({ stil: type === 'glider' ? 'skoyting' : 'klassisk', type, lag: lag.map(([rolle, produkt]) => ({ rolle, produkt })), ts: Date.now() - dagerSiden * 86_400_000, turer });

const rec = stabel('hardvoks', [['Binder', 'VG35'], ['Dagens voks', 'VP45']]);

// Skipark
const ny = stabel('hardvoks', [['Dagens voks', 'VP45']]);
sjekk('ingen forrige = ny', vurderPåfylling(undefined, ny).handling, 'ny');
sjekk('varmere hardvoks = topplag', vurderPåfylling(smør('hardvoks', [['Dagens voks', 'VP40']]), ny).handling, 'topplag');
sjekk('samme hardvoks = topplag', vurderPåfylling(smør('hardvoks', [['Dagens voks', 'VP45']]), ny).handling, 'topplag');
sjekk('mye kaldere hardvoks (rød under, blå oppå) = rens', vurderPåfylling(smør('hardvoks', [['Dagens voks', 'VP65']]), ny).handling, 'rens');
sjekk('litt kaldere hardvoks = topplag som tynt dekke', vurderPåfylling(smør('hardvoks', [['Dagens voks', 'VP55']]), ny).handling, 'topplag');
sjekk('smurt opp til blå ekstra, fiolett på toppen = topplag', vurderPåfylling(smør('hardvoks', [['Binder', 'VG35'], ['Dagens voks', 'VP45'], ['Dekke 1', 'VP40']]), stabel('hardvoks', [['Dagens voks', 'VP55']])).handling, 'topplag');
sjekk('øverste lag teller, ikke dagens: dekke VP40 under ny VP65 er fortsatt fint', vurderPåfylling(smør('hardvoks', [['Dagens voks', 'VP45'], ['Dekke 1', 'VP40']]), stabel('hardvoks', [['Dagens voks', 'VP65']])).handling, 'topplag');
sjekk('klister -> hardvoks = rens', vurderPåfylling(smør('klister', [['Dagens klister', 'KX65']]), ny).handling, 'rens');
sjekk('hardvoks -> klister = rens', vurderPåfylling(smør('hardvoks', [['Dagens voks', 'VP45']]), stabel('klister', [['Dagens klister', 'KX65']])).handling, 'rens');
sjekk('4 turer = rens', vurderPåfylling(smør('hardvoks', [['Dagens voks', 'VP40']], 4), ny).handling, 'rens');
sjekk('3 turer = topplag', vurderPåfylling(smør('hardvoks', [['Dagens voks', 'VP40']], 3), ny).handling, 'topplag');
sjekk('15 dager gammel = rens', vurderPåfylling(smør('hardvoks', [['Dagens voks', 'VP40']], 1, 15), ny).handling, 'rens');
sjekk('klister varmere = topplag', vurderPåfylling(smør('klister', [['Dagens klister', 'KX45N']]), stabel('klister', [['Dagens klister', 'KX65']])).handling, 'topplag');
sjekk('glider: bytte uten temperatur = rens', vurderPåfylling(smør('glider', [['Glider', 'HS7']]), stabel('glider', [['Glider', 'HS8']])).handling, 'rens');
const medT = (g: string, t: number): Stabel => ({ ...stabel('glider', [['Glider', g]]), tSnitt: t });
sjekk('glider: HS7 på, snø −3 °C (innenfor produktets område) = behold', vurderPåfylling(smør('glider', [['Glider', 'HS7']]), medT('HS8', -3)).behold, true);
sjekk('glider: HS7 på, snø +1 °C (utenfor monn) = rens', vurderPåfylling(smør('glider', [['Glider', 'HS7']]), medT('HS8', 1)).handling, 'rens');
sjekk('glider: HS8 på, snø −9 °C (kaldere, utenfor) = rens', vurderPåfylling(smør('glider', [['Glider', 'HS8']]), medT('HS6', -9)).handling, 'rens');
sjekk('glider: HS8 -> HS7 (kaldere) = rens', vurderPåfylling(smør('glider', [['Glider', 'HS8']]), stabel('glider', [['Glider', 'HS7']])).handling, 'rens');

// Felle og rubb. Syntetisk døgn rundt turen: temp(h) og nedbør(h) for hver time (UTC).
const lun: any = (trails as any[]).find((t) => t.navn === 'Lundane');
const sek = lagSeksjoner(lun.punkter as Punkt[]);
const start = Date.parse('2026-02-10T09:00:00Z');
const døgn = (f: (h: number) => Partial<Vær>): Vær[] => Array.from({ length: 24 * 15 }, (_, i) => { const ts = start - 14 * 86400_000 + i * 3600_000; return { ts, temp: 0, nedbor: 0, rh: 0.8, vind: 1, sw: 0, ...f(new Date(ts).getUTCHours()) }; });
const kjør = (stil: 'felle' | 'rubb' | 'klassisk', f: (h: number) => Partial<Vær>) => {
  const t = døgn(f);
  const sn = analyserSnø(t, start);
  const tur = planTur({ seksjoner: sek, timer: t.filter((x) => x.ts >= start - 3 * 3600_000), startTs: start, tempoKmt: 5, refH: 838 });
  return byggSmøring(stil, tur, sn, sek);
};
const sludd = kjør('rubb', () => ({ temp: 1, nedbor: 0.8 }));
sjekk('rubb: sludd +1 °C er egnet', sludd.egnet, true);
sjekk('rubb: egnet gir festesone Rubb', sludd.lag[0].produkt, 'Rubb');
const tørt = kjør('rubb', () => ({ temp: 1, nedbor: 0 }));
sjekk('rubb: ingen sludd, frarådes', tørt.egnet, false);
sjekk('rubb: frarådes gir alternativ', !!tørt.alternativ && tørt.alternativ.lag.length > 0, true);
sjekk('rubb: frarådes har ingen egne lag', tørt.lag.length, 0);
const minus = kjør('rubb', (h) => ({ temp: h >= 12 || h < 4 ? -4 : 1, nedbor: 0.8 }));
sjekk('rubb: sludd men ordentlig minus i vinduet, frarådes', minus.egnet, false);
sjekk('rubb: minus nevnes som grunn', minus.advarsler.some((a) => a.includes('minus')), true);
const kaldSludd = kjør('rubb', () => ({ temp: -3, nedbor: 0.8 }));
sjekk('rubb: snø ved −3 °C frarådes', kaldSludd.egnet, false);
for (const [navn, f] of [['kaldt', () => ({ temp: -12 })], ['sludd', () => ({ temp: 1, nedbor: 1 })], ['mildt', () => ({ temp: 4 })]] as const) {
  const fl = kjør('felle', f);
  sjekk(`felle: virker alltid (${navn})`, fl.egnet && fl.lag[0].produkt === 'Felle', true);
}
sjekk('felle: ingen advarsler om feil smøring', kjør('felle', () => ({ temp: -12 })).advarsler.length, 0);

// Alternativer fra skiparken (klassisk tur)
const alt = (eier: ('felle' | 'rubb' | 'klassisk')[], f: (h: number) => Partial<Vær>) => {
  const t = døgn(f);
  const sn = analyserSnø(t, start);
  const tur = planTur({ seksjoner: sek, timer: t.filter((x) => x.ts >= start - 3 * 3600_000), startTs: start, tempoKmt: 5, refH: 838 });
  return byggAlternativer(eier, tur, sn, sek, byggSmøring('klassisk', tur, sn, sek)).map((a) => a.stil);
};
sjekk('alternativ: sludd + rubb og felle i parken gir begge', alt(['rubb', 'felle'], () => ({ temp: 1, nedbor: 0.8 })), ['rubb', 'felle']);
sjekk('alternativ: tomt skipark gir ingen', alt([], () => ({ temp: 1, nedbor: 0.8 })), []);
sjekk('alternativ: rubb i parken men tørt føre gir ikke rubb', alt(['rubb'], () => ({ temp: -8 })), []);
sjekk('alternativ: stabilt kaldt føre gir ikke felle', alt(['felle'], () => ({ temp: -10 })), []);
sjekk('alternativ: skiftende temperatur gir felle', alt(['felle'], (h) => ({ temp: h >= 6 && h < 18 ? 3 : -4 })), ['felle']);

// Robuste ytterpunkter: ett kort parti avgjør ikke, et langt strekk gjør
const lik = Array(20).fill(250);
sjekk('persentil: 1 av 20 biter i skygge (5 %) påvirker ikke 5. persentil', vektetPersentil([...Array(19).fill(0), -6], lik, 0.05), 0);
sjekk('persentil: 4 av 20 biter (20 %) påvirker 5. persentil', vektetPersentil([...Array(16).fill(0), ...Array(4).fill(-6)], lik, 0.05), -6);
sjekk('persentil: 1 av 20 varme biter (5 %) påvirker ikke 95. persentil', -vektetPersentil([...Array(19).fill(0), 6].map((x) => -x), lik, 0.05), 0);
sjekk('persentil: lange biter veier mer', vektetPersentil([0, -6], [250, 1000], 0.05), -6);

// Skygge teller bare ved minst 10 % av løypa
const TERR = (hor: number) => [[0, 180, 0, Array(16).fill(hor)]] as any;
const høyTid = Date.parse('2026-03-10T11:00:00Z');
const blokk = terrengFaktor(TERR(80)[0], høyTid, 59.57, 7.37);
sjekk('terreng: blokkert horisont gir skygge og lav solfaktor', [Math.round(blokk.faktor * 100), blokk.skygge], [30, true]);
sjekk('terreng: ignorerSkygge gir full solfaktor men melder skygge', terrengFaktor(TERR(80)[0], høyTid, 59.57, 7.37, true).faktor > 0.3, true);

// Rute: hovedløype + tilhørende fra samme start
const alleL = (trails as any[]).map((x) => ({ ...x, start: x.punkter[0] })); // appen får `start` fra løypelisten i databasen
const lund = alleL.find((x) => x.navn === 'Lundane');
const tilh = tilhørende(lund, alleL);
sjekk('rute: Galten hører til Lundane (samme start)', tilh.map((x) => x.navn), ['Galten']);
const rute = byggRute(lund, tilh);
sjekk('rute: lengden er summen (±1 %)', Math.abs(rute.lengde_m - (lund.lengde_m + tilh[0].lengde_m)) / rute.lengde_m < 0.01, true);
sjekk('rute: avstanden øker jevnt', rute.punkter.every((q, i) => i === 0 || q[3] >= rute.punkter[i - 1][3]), true);
sjekk('rute: ender ved start', [rute.punkter[0][0], rute.punkter[0][1]], [rute.punkter[rute.punkter.length - 1][0], rute.punkter[rute.punkter.length - 1][1]]);
sjekk('rute: uten ekstra er den uendret', byggRute(lund, []), lund);

// Forenklet: bare dagens smøring (ingen base, mellomlag eller dekke) [Bruker]
const full = stabel('hardvoks', [['Binder', 'VG35'], ['Base (kaldere)', 'VP40'], ['Dagens voks', 'VP45'], ['Dekke 1', 'VP40']]);
sjekk('forenklet hardvoks: bare dagens', forenklet(full).lag.map((l) => l.produkt), ['VP45']);
sjekk('forenklet klister: bare dagens', forenklet(stabel('klister', [['Baseklister', 'KB20C'], ['Isklister', 'KX30'], ['Mellomlag', 'KX45N'], ['Dagens klister', 'KX65']])).lag.map((l) => l.produkt), ['KX65']);
sjekk('forenklet glider uendret', forenklet(stabel('glider', [['Glider', 'HS7']])).lag.map((l) => l.produkt), ['HS7']);
sjekk('forenklet rører ikke originalen', full.lag.length, 4);

if (feil) { console.error(`${feil} feil`); process.exit(1); }
console.log('Alle sjekker OK');

// ---- Merker ----
import { MERKE_IDER, SYSTEMER, ALLE_PRODUKTER, glideFor as gF, hardvoksFor as hF, klisterFor as kF, produkt as pr, type Smøresystem } from '../src/engine';
const kjørMerke = (stil: 'klassisk' | 'skoyting', temp: number, sys: Smøresystem, fuktig = false) => {
  const t = døgn(() => ({ temp, nedbor: fuktig ? 0.8 : 0 }));
  const sn = analyserSnø(t, start);
  const tur = planTur({ seksjoner: sek, timer: t.filter((x) => x.ts >= start - 3 * 3600_000), startTs: start, tempoKmt: 5, refH: 838 });
  return byggSmøring(stil, tur, sn, sek, false, sys);
};
sjekk('produktnavn er unike på tvers av merker', new Set(ALLE_PRODUKTER.map((p) => p.navn)).size, ALLE_PRODUKTER.length);
for (const id of MERKE_IDER) {
  const s = SYSTEMER[id];
  const sortert = (l: { omr: [number, number] }[]) => l.every((p, i) => i === 0 || p.omr[0] + p.omr[1] >= l[i - 1].omr[0] + l[i - 1].omr[1]);
  sjekk(`${id}: hardvoks sortert kaldt til varmt`, sortert(s.hardvoks), true);
  sjekk(`${id}: klister sortert kaldt til varmt`, sortert(s.klister), true);
  sjekk(`${id}: glider sortert kaldt til varmt`, sortert(s.glider), true);
  sjekk(`${id}: alle oversiktsprodukter finnes via produkt()`, s.oversikt.every((g) => g.liste.every((p) => pr(p.navn) === p)), true);
  for (const t of [-25, -12, -6, -2, 0.5, 4]) {
    for (const [stil, fuktig] of [['klassisk', false], ['klassisk', true], ['skoyting', false]] as const) {
      const st = kjørMerke(stil, t, s, fuktig);
      sjekk(`${id}: ${stil}${fuktig ? ' fuktig' : ''} ${t} °C gir lag av eget merke`, st.lag.length > 0 && st.lag.every((l) => (pr(l.produkt)?.merke ?? 'swix') === id), true);
    }
  }
}
sjekk('Toko −5: rød', SYSTEMER.toko.hardvoks[hF(-5, SYSTEMER.toko)].navn, 'Toko Rød');
sjekk('Rode 2 °C: P50', SYSTEMER.rode.hardvoks[hF(2, SYSTEMER.rode)].navn, 'Rode P50');
sjekk('Ski Go −15 glider: blå', gF(-15, SYSTEMER.skigo).navn, 'Skigo XC glider blå');
sjekk('klisterFor gir gyldig produkt for alle merker', MERKE_IDER.every((id) => !!SYSTEMER[id].klister[kF(1, SYSTEMER[id])]), true);
console.log('Merketester ferdig');
import { innkjøpsforslag } from '../src/engine';
const kjøp0 = innkjøpsforslag([-12, 2], []);
sjekk('innkjøp: tomt lager foreslår hardvoks, klister, glider og binder', ['hard', 'klister', 'glid', 'binder'].every((k) => kjøp0.some((x) => (k === 'hard' ? x.produkt.linje === 'VP' || x.produkt.linje === 'V' && !x.produkt.rolle : k === 'klister' ? x.produkt.linje === 'K' : k === 'glid' ? x.produkt.linje === 'G' : x.produkt.rolle === 'binder'))), true);
sjekk('innkjøp: alle er Swix', kjøp0.every((x) => (x.produkt.merke ?? 'swix') === 'swix'), true);
const eier = kjøp0.map((x) => x.produkt.navn);
sjekk('innkjøp: eier du alt foreslås ingenting', innkjøpsforslag([-12, 2], eier).length, 0);
const uten = innkjøpsforslag([-12, 2], eier.filter((n) => n !== kjøp0[0].produkt.navn));
sjekk('innkjøp: mangler ett produkt foreslås bare det', uten.map((x) => x.produkt.navn), [kjøp0[0].produkt.navn]);
sjekk('innkjøp: overlappende Toko-voks hindrer forslag', innkjøpsforslag([-12, 2], ['Toko Blå', 'Toko Rød', 'Toko Gul', 'Toko X-Cold']).filter((x) => x.produkt.linje === 'VP').length < kjøp0.filter((x) => x.produkt.linje === 'VP').length, true);
console.log(kjøp0.map((x) => `${x.produkt.navn} (${x.grunn})`).join('\n'));
import { soneFor, soneVurdering } from '../src/engine';
sjekk('sone: −10 kald', soneFor(-10), 'kald'); sjekk('sone: −4 mid', soneFor(-4), 'mid'); sjekk('sone: 0 varm', soneFor(0), 'varm');
sjekk('sone: passer = ingen melding', soneVurdering('mid', -4), null);
sjekk('sone: ikke valgt = ingen melding', soneVurdering(undefined, -12), null);
sjekk('sone: kald ski på varm snø gir melding', !!soneVurdering('kald', 1)?.includes('varm'), true);

// ---- Kontrollfunn: snølogikk, klister i kulde, glidesone, lagantall, lager i ett merke, innkjøp, værVed ----
import { byggMedLager, værVed, innkjøpsforslag as innkjøp2, MAKS_LAG } from '../src/engine';
const serie = (f: (ts: number, dagerSiden: number, h: number) => Partial<Vær>): Vær[] =>
  Array.from({ length: 24 * 15 }, (_, i) => { const ts = start - 14 * 86400_000 + i * 3600_000; const h = new Date(ts).getUTCHours(); return { ts, temp: -5, nedbor: 0, rh: 0.8, vind: 1, sw: 0, ...f(ts, (start - ts) / 86400_000, h) }; });
const tur5 = (t: Vær[]) => planTur({ seksjoner: sek, timer: t.filter((x) => x.ts >= start - 3 * 3600_000), startTs: start, tempoKmt: 5, refH: 838 });
// mild-og-frost-dager 13–8 døgn siden, så kaldt
const skorpe = (ts: number, d: number, h: number): Partial<Vær> => (d > 8 && d < 13.5 ? { temp: h >= 8 && h <= 16 ? 4 : -9, sw: h >= 8 && h <= 16 ? 500_000 : 0 } : {});
const kald = serie((ts, d, h) => ({ ...skorpe(ts, d, h), ...(d <= 8 ? { temp: -6 } : {}) }));
sjekk('snø: gammel skorpe uten snø oppå = omdannet', analyserSnø(kald, start).type, 'omdannet');
const begravd = serie((ts, d, h) => ({ ...skorpe(ts, d, h), ...(d <= 8 ? { temp: -6 } : {}), ...(d > 3.2 && d < 4.2 ? { nedbor: 2.5, temp: -3 } : {}) }));
sjekk('snø: 60 mm snø oppå skorpa begraver den (ikke omdannet)', analyserSnø(begravd, start).type, 'ny');
const enMild = serie((ts, d, h) => (d > 9.5 && d < 10.5 ? { temp: h >= 8 && h <= 16 ? 1.2 : -1 } : { temp: -6 }));
sjekk('snø: én svak mild dag er ikke omdanning', analyserSnø(enMild, start).type, 'ny');
// klister bare når det ikke er dyp kulde
const skarpKald = serie((ts, d, h) => ({ ...skorpe(ts, d, h), ...(d <= 8 ? { temp: -14 } : {}) }));
const snKald = analyserSnø(skarpKald, start);
const stKald = byggSmøring('klassisk', tur5(skarpKald), snKald, sek);
sjekk('klister ikke ved −14 °C selv med skarp snø', stKald.type, 'hardvoks');
sjekk('−14 °C bruker binder under hardvoks', stKald.lag.some((l) => l.rolle === 'Binder'), true);
// V05 for veldig kaldt
const veldigKald = serie(() => ({ temp: -22 }));
const stV = byggSmøring('klassisk', tur5(veldigKald), analyserSnø(veldigKald, start), sek);
sjekk('−22 °C: Swix velger V05', stV.lag.find((l) => l.rolle === 'Dagens voks')?.produkt, 'V05');
sjekk('V05 dekker −22, ingen utenfor-område-advarsel', stV.advarsler.some((a) => a.includes('dekker ikke')), false);
// Klassisk har glidesone
const mild = serie(() => ({ temp: -5 }));
const stM = byggSmøring('klassisk', tur5(mild), analyserSnø(mild, start), sek);
sjekk('klassisk har glidesone først', stM.lag[0].rolle, 'Glidesone (foran og bak)');
sjekk('forenklet beholder glidesone', forenklet(stM).lag.some((l) => l.rolle === 'Glidesone (foran og bak)'), true);
sjekk('vurderPåfylling ser ikke på glidesonen som toppen', vurderPåfylling({ stil: 'klassisk', type: 'hardvoks', lag: stM.lag.map((l) => ({ rolle: l.rolle, produkt: l.produkt })), ts: start, turer: 1 }, stM, start + 1000).handling, 'topplag');
// Lagantall
const stigende = serie((ts) => ({ temp: -11 + Math.max(0, (new Date(ts).getUTCHours() - 6)) * 1.1, nedbor: 0.5 }));
const stSt = byggSmøring('klassisk', tur5(stigende), analyserSnø(stigende, start), sek);
const grep = stSt.lag.filter((l) => !l.rolle.startsWith('Glidesone')).reduce((s, l) => s + parseInt(l.antall.split('–').pop()!, 10), 0);
sjekk(`lagantall høyst ${MAKS_LAG}`, grep <= MAKS_LAG, true);
// Utenfor området gir advarsel
const varmNy = serie(() => ({ temp: 5, nedbor: 0 }));
const stVarm = byggSmøring('klassisk', tur5(varmNy), analyserSnø(varmNy, start), sek);
sjekk('+5 °C: advarsel når valgt produkt ikke dekker', stVarm.advarsler.some((a) => a.includes('dekker ikke')) || stVarm.type === 'klister', true);
// Sludd i hardvoks gir advarsel
const sluddHard = serie(() => ({ temp: -0.5, nedbor: 0.8 }));
const stSl = byggSmøring('klassisk', tur5(sluddHard), analyserSnø(sluddHard, start), sek);
sjekk('hardvoks i sludd advarer', stSl.type === 'hardvoks' ? stSl.advarsler.some((a) => a.includes('snøballe')) : true, true);
// Lager: ett merke, alternativer
const tNy = tur5(mild); const sNy = analyserSnø(mild, start);
const lagerBland = ['VP40', 'VP45', 'VG35', 'Toko Rød', 'Toko Blå', 'Toko Base grønn'];
const bl = byggMedLager('klassisk', tNy, sNy, sek, false, lagerBland);
const merker = new Set(bl.lag.filter((l) => !l.rolle.startsWith('Glidesone')).map((l) => pr(l.produkt)?.merke ?? 'swix'));
sjekk('lager: alle grepslag er fra ETT merke', merker.size, 1);
sjekk('lager: Swix foretrekkes når du har det', [...merker][0], 'swix');
sjekk('lager: Toko nevnes som alternativ', !!bl.alternativer?.some((a) => a.startsWith('Toko')), true);
sjekk('lager: ingen duplikat av dagens voks som dekke', new Set(bl.lag.filter((l) => l.rolle.startsWith('Dekke')).map((l) => l.produkt)).has(bl.lag.find((l) => l.rolle === 'Dagens voks')!.produkt), false);
sjekk('lager: bare Toko gir Toko-stabel', new Set(byggMedLager('klassisk', tNy, sNy, sek, false, ['Toko Rød', 'Toko Blå', 'Toko Gul']).lag.filter((l) => l.rolle === 'Dagens voks' || l.rolle === 'Dekke 1').map((l) => pr(l.produkt)?.merke)).has('toko'), true);
sjekk('lager: tomt lager = Swix', byggMedLager('klassisk', tNy, sNy, sek, false, []).lag.map((l) => l.produkt), byggSmøring('klassisk', tNy, sNy, sek).lag.map((l) => l.produkt));
sjekk('lager: bare glidere gir advarsel om manglende voks', byggMedLager('klassisk', tNy, sNy, sek, false, ['HS7']).advarsler.some((a) => a.includes('ingen hardvoks') || a.includes('ingen klister')), true);
sjekk('lager: skøyting fra Toko-glider', byggMedLager('skoyting', tNy, sNy, sek, false, ['Toko Performance rød']).lag[0].produkt, 'Toko Performance rød');
// Innkjøp bare ved hull
sjekk('innkjøp: ingen hull = ingen forslag', innkjøp2([-9, -5], ['VP40', 'VG35', 'KB20C', 'KX35N', 'HS6', 'HS7']).length, 0);
const hullKjøp = innkjøp2([-9, 1], ['VP40', 'VG35', 'KB20C', 'KX35N', 'HS6', 'HS7', 'HS8']);
sjekk('innkjøp: foreslår noe varmere hardvoks for hullet', hullKjøp.some((x) => x.produkt.linje === 'VP' && x.produkt.omr[1] >= 0), true);
sjekk('innkjøp: foreslår ikke det du dekker fra før', hullKjøp.some((x) => x.produkt.navn === 'VP40'), false);
// værVed etter siste time
sjekk('værVed etter siste time gir siste', værVed(mild, start + 99 * 86400_000).ts, mild[mild.length - 1].ts);
// Lagre smøring for en tur: samme tur erstatter, ny tur teller
import { lagreSmøring as lagre } from '../src/engine';
const stMål = byggSmøring('klassisk', tNy, sNy, sek);
const v1 = lagre('klassisk', stMål, undefined, vurderPåfylling(undefined, stMål, start), start, '2026-11-05');
const v2 = lagre('klassisk', stMål, v1, vurderPåfylling(v1, stMål, start), start + 1000, '2026-11-05');
sjekk('samme tur lagres på nytt: ingen ny tur', v2.turer, v1.turer);
sjekk('mål huskes', v2.mål, '2026-11-05');
// Research-regler (nov 2026): lagantall, klister, toleranse
import { lagGrense, LAG, KLISTER_KALDGRENSE } from '../src/engine';
sjekk('lagGrense kald', lagGrense(-8, 15), 6);
sjekk('lagGrense kald lang tur', lagGrense(-8, 32), 8);
sjekk('lagGrense rundt 0', lagGrense(0, 15), 5);
sjekk('klister kaldgrense −8 (Nystad)', KLISTER_KALDGRENSE, -8);
const gr = (st: Stabel) => st.lag.filter((l) => !l.rolle.startsWith('Glidesone')).reduce((s, l) => s + (parseInt(l.antall.split('–').pop() as string, 10) || 0), 0);
sjekk('kald snø: høyst 6 lag', gr(byggSmøring('klassisk', tur5(serie(() => ({ temp: -9 }))), analyserSnø(serie(() => ({ temp: -9 })), start), sek)) <= 6, true);
const null0 = serie(() => ({ temp: 0.5, sw: 800_000 }));
const st0 = byggSmøring('klassisk', tur5(null0), analyserSnø(null0, start), sek);
sjekk('rundt 0: høyst 5 lag', st0.type === 'klister' || gr(st0) <= 5, true);
// Nysnø-restart (5 cm) uavhengig av alder
const gammelSnø = serie((ts, d, h) => ({ ...skorpe(ts, d, h), ...(d <= 8 ? { temp: -6 } : {}), ...(d > 6 && d < 6.1 ? { nedbor: 6, temp: -4 } : {}) }));
sjekk('5 cm nysnø for 6 døgn siden begraver skorpa: ny snø', analyserSnø(gammelSnø, start).type, 'ny');
const litenSnø = serie((ts, d, h) => ({ ...skorpe(ts, d, h), ...(d <= 8 ? { temp: -6 } : {}), ...(d > 6 && d < 6.1 ? { nedbor: 2, temp: -4 } : {}) }));
sjekk('2 cm nysnø begraver ikke skorpa', analyserSnø(litenSnø, start).type, 'omdannet');
sjekk('nysnøOppå registreres', Math.round(analyserSnø(litenSnø, start).nysnøOppå), 4);
// Swix' doble område: omdannet snø velger fra gammel-snø-kolonnen
const kaldFri = serie(() => ({ temp: -6.5, rh: 0.95, vind: 6 }));
const tK = tur5(kaldFri);
const sNyK: SnøAnalyse = { ...analyserSnø(kaldFri, start), type: 'ny', skarphet: 10 };
const sGml: SnøAnalyse = { ...sNyK, type: 'omdannet' };
const dagVoksNavn = (sn: SnøAnalyse) => byggSmøring('klassisk', tK, sn, sek).lag.find((l) => l.rolle === 'Dagens voks')!.produkt;
sjekk('dobbelt område: ny og gammel snø gir ulik voks', dagVoksNavn(sNyK) !== dagVoksNavn(sGml), true);
// Klister med dekke
const stKl = byggSmøring('klassisk', tur5(kald), analyserSnø(kald, start), sek);
sjekk('klister under 0 °C får voksdekke', stKl.type === 'klister' && stKl.lag.some((l) => l.rolle.startsWith('Voksdekke')), true);
sjekk('kald omdannet snø: KX30 som dagens klister', stKl.lag.find((l) => l.rolle === 'Dagens klister')?.produkt, 'KX30');
sjekk('voksdekke: 2–3 lag', stKl.lag.find((l) => l.rolle.startsWith('Voksdekke'))?.antall, '2–3 lag');
// Skorpa varer til det snør igjen: 25 døgn gammel skorpe er fortsatt omdannet
const lang = Array.from({ length: 24 * 31 }, (_, i): Vær => { const ts = start - 30 * 86400_000 + i * 3600_000; const d = (start - ts) / 86400_000; const h = new Date(ts).getUTCHours(); const mild = d > 21 && d < 25; return { ts, temp: mild ? (h >= 8 && h <= 16 ? 4 : -9) : -6, nedbor: 0, rh: 0.8, vind: 1, sw: mild && h >= 8 && h <= 16 ? 500_000 : 0 }; });
sjekk('uten lagret status ser vinduet (14 d) ingen skorpe', analyserSnø(lang, start).type, 'ny');
const statusO = { type: 'omdannet' as const, skarphet: 80, ts: start - 20 * 86400_000 };
sjekk('lagret omdannet status varer til det snør igjen', analyserSnø(lang, start, statusO).type, 'omdannet');
sjekk('beholdt status har uendret tidspunkt', analyserSnø(lang, start, statusO).status.ts, statusO.ts);
const langSnø = lang.map((x) => (x.ts > start - 5 * 86400_000 && x.ts < start - 5 * 86400_000 + 3 * 3600_000 ? { ...x, nedbor: 3, temp: -4 } : x));
sjekk('5 cm nysnø etter lagret status nullstiller', analyserSnø(langSnø, start, statusO).type, 'ny');
sjekk('lagret status ny påvirker ikke', analyserSnø(lang, start, { type: 'ny', skarphet: 0, ts: start - 20 * 86400_000 }).type, 'ny');
// Smelting: +1 med vind tiner ikke; solskorpe ved minus med sterk sol; sterk vind kjøler bort sola
const dagMed = (maks: number, vind: number, sw: number, rh = 0.7) => serie((ts, d, h) => (d > 4 && d < 8 ? { temp: h >= 8 && h <= 16 ? maks : -9, vind, rh, sw: h >= 8 && h <= 16 ? sw : 0 } : { temp: -6, vind, rh }));
sjekk('+1 °C med 4 m/s vind og lite sol tiner ikke (feb)', analyserSnø(dagMed(1, 4, 300_000), start).type, 'ny');
sjekk('+1 °C med 4 m/s vind i FUKTIG luft (0,95) tiner (vind øker smelting)', analyserSnø(dagMed(1, 4, 300_000, 0.95), start).type, 'omdannet');
sjekk('+4 °C uten vind gir skorpe', analyserSnø(dagMed(4, 1, 500_000), start).type, 'omdannet');
sjekk('solskorpe: −2 °C, 600 W/m², stille = omdannet', analyserSnø(dagMed(-2, 1, 2_160_000), start).type, 'omdannet');
sjekk('solskorpe kjøles bort av 9 m/s vind', analyserSnø(dagMed(-2, 9, 2_160_000), start).type, 'ny');
sjekk('−6 °C med sol gir ingen solskorpe', analyserSnø(dagMed(-6, 1, 2_160_000), start).type, 'ny');
// KX30 og KX35N er byttbare
const stKX = byggMedLager('klassisk', tur5(kald), analyserSnø(kald, start), sek, false, ['KB20C', 'KX35N']);
sjekk('KX35N i stedet for KX30: brukes uten advarsel', stKX.lag.some((l) => l.produkt === 'KX35N') && !stKX.advarsler.some((a) => a.includes('KX30')), true);
// Isskorpe: regn på snø, så frost [Forslag]
const regnFrost = (mm: number, frost: number) => serie((ts, d, h) => (d > 1.5 ? { temp: -3 } : d > 0.5 ? { temp: 2, nedbor: mm / 24 } : { temp: frost }));
sjekk('isskorpe: 9 mm regn + −1,5 °C frost gir skarphet ≥ 70', analyserSnø(regnFrost(9, -1.5), start).skarphet >= 70, true);
sjekk('isskorpe: 20 mm regn + frost gir full skarphet (isklister)', Math.round(analyserSnø(regnFrost(20, -2), start).skarphet), 100);
sjekk('isskorpe: regn uten frost etterpå gir ikke gulv', analyserSnø(regnFrost(9, 3), start).skarphet < 70, true);
sjekk('isskorpe: 3 mm regn er for lite', analyserSnø(regnFrost(3, -2), start).skarphet < 70, true);
// Smelteskorpe: mange varme timer uten regn, så frost [Forslag]
const smeltFrost = (varmT: number, frost: number) => serie((ts, d, h) => (d > 1.5 ? { temp: -3 } : d > 0.5 ? { temp: h >= 8 && h < 16 ? varmT : frost } : { temp: frost }));
sjekk('smelteskorpe: 8 timer +4 °C uten regn, så −2 °C frost, gir skarphet ≥ 60', analyserSnø(smeltFrost(4, -2), start).skarphet >= 60, true);
sjekk('smelteskorpe: bare +1,5 °C gir ikke gulv', analyserSnø(smeltFrost(1.5, -2), start).skarphet < 60, true);
sjekk('smelteskorpe: smelting uten frost etterpå utløser ikke regelen', analyserSnø(smeltFrost(4, 2), start).forklaring.some((t) => t.includes('Smelteskorpe')), false);
sjekk('smelteskorpe: med frost etterpå utløser regelen', analyserSnø(smeltFrost(4, -2), start).forklaring.some((t) => t.includes('Smelteskorpe')), true);
sjekk('smelteskorpe: gir ikke isklister (under 90) alene', analyserSnø(smeltFrost(6, -3), start).skarphet < 90, true);
console.log('Kontrollfunn-tester ferdig');
