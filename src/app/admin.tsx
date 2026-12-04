import { useCallback, useEffect, useMemo, useState } from 'react';
import { Platform, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Hero } from '@/components/ski/hero';
import { Chip, Kort } from '@/components/ski/ui';
import { ThemedText } from '@/components/themed-text';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { glidTekst, grepTekst, type Logg } from '@/data/logg';
import { neon } from '@/data/neon';
import { usePremium } from '@/data/premium';
import { useTheme } from '@/hooks/use-theme';

type RegelRad = { id: string; verdier: Record<string, unknown>; endret?: string };
type Filter = 'alle' | 'bakglatt' | 'klabb' | 'malt';

const tall = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const fmt = (v: number | null, d = 1) => (v === null ? '–' : v.toFixed(d).replace('.', ','));
const fortegn = (v: number | null) => (v === null ? '–' : `${v > 0 ? '+' : ''}${fmt(v)} °C`);
const snitt = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const datoTekst = (iso: string) =>
  new Intl.DateTimeFormat('nb-NO', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Oslo' }).format(Date.parse(iso));

const SONER = [
  { navn: 'Kaldt (< −8 °C)', test: (t: number) => t < -8 },
  { navn: '−8 til −3 °C', test: (t: number) => t >= -8 && t < -3 },
  { navn: '−3 til 0 °C', test: (t: number) => t >= -3 && t <= 0 },
  { navn: 'Mildt (> 0 °C)', test: (t: number) => t > 0 },
];

export default function AdminKalibrering() {
  const theme = useTheme();
  const { klar, bruker } = usePremium();
  const [erAdmin, setErAdmin] = useState<boolean | null>(null);
  const [logger, setLogger] = useState<Logg[]>([]);
  const [regler, setRegler] = useState<RegelRad[]>([]);
  const [laster, setLaster] = useState(false);
  const [feil, setFeil] = useState('');
  const [filter, setFilter] = useState<Filter>('alle');

  const hent = useCallback(async () => {
    if (Platform.OS !== 'web' || !bruker) return;
    setLaster(true);
    setFeil('');
    try {
      const db = neon();
      const { data: adm, error: admFeil } = await db.from('admin').select('user_id').limit(1);
      if (admFeil) throw admFeil;
      const ok = Array.isArray(adm) && adm.length > 0;
      setErAdmin(ok);
      if (!ok) return;
      const [lRes, rRes] = await Promise.all([
        db.from('smoring_logg').select('*').order('tid', { ascending: false }).limit(300),
        db.from('regel').select('id, verdier, endret').order('id'),
      ]);
      if (lRes.error) throw lRes.error;
      setLogger((lRes.data ?? []) as Logg[]);
      if (!rRes.error) setRegler((rRes.data ?? []) as RegelRad[]);
    } catch (e) {
      setFeil(String((e as Error)?.message ?? e));
    } finally {
      setLaster(false);
    }
  }, [bruker]);

  useEffect(() => {
    if (klar && bruker && Platform.OS === 'web') void hent();
  }, [klar, bruker, hent]);

  const stats = useMemo(() => {
    const medGrep = logger.filter((l) => l.grep !== null);
    const bakglatt = medGrep.filter((l) => (l.grep ?? 0) < 0).length;
    const god = medGrep.filter((l) => l.grep === 0).length;
    const klabb = medGrep.filter((l) => (l.grep ?? 0) > 0).length;
    const medGlid = logger.filter((l) => l.glid !== null);
    const glidTregt = medGlid.filter((l) => l.glid === -1).length;
    const glidOk = medGlid.filter((l) => l.glid === 0).length;
    const glidFort = medGlid.filter((l) => l.glid === 1).length;

    const avvikAlle: number[] = [];
    const avvikSol: number[] = [];
    const avvikSkygge: number[] = [];
    for (const l of logger) {
      const mSnitt = tall(l.modell?.tSnitt);
      if (mSnitt === null || l.snotemp_malt === null) continue;
      const diff = mSnitt - l.snotemp_malt; // positiv = modellen er varmere enn målt
      avvikAlle.push(diff);
      const sw = tall(l.modell?.swMaks);
      if (sw !== null && sw > 150) avvikSol.push(diff);
      else avvikSkygge.push(diff);
    }

    const perSone = SONER.map((s) => {
      const treff = medGrep.filter((l) => {
        const t = tall(l.modell?.tSnitt);
        return t !== null && s.test(t);
      });
      return {
        navn: s.navn,
        n: treff.length,
        bakglatt: treff.filter((l) => (l.grep ?? 0) < 0).length,
        god: treff.filter((l) => l.grep === 0).length,
        klabb: treff.filter((l) => (l.grep ?? 0) > 0).length,
      };
    });

    return {
      antall: logger.length,
      medGrep: medGrep.length,
      bakglatt,
      god,
      klabb,
      glidTregt,
      glidOk,
      glidFort,
      avvikAlle: snitt(avvikAlle),
      avvikSol: snitt(avvikSol),
      avvikSkygge: snitt(avvikSkygge),
      antallMalt: avvikAlle.length,
      antallSol: avvikSol.length,
      antallSkygge: avvikSkygge.length,
      perSone,
    };
  }, [logger]);

  const viste = useMemo(() => {
    if (filter === 'bakglatt') return logger.filter((l) => (l.grep ?? 0) < 0);
    if (filter === 'klabb') return logger.filter((l) => (l.grep ?? 0) > 0);
    if (filter === 'malt') return logger.filter((l) => l.snotemp_malt !== null);
    return logger;
  }, [logger, filter]);

  if (Platform.OS !== 'web') {
    return (
      <ScrollView style={{ backgroundColor: theme.background }} contentContainerStyle={{ alignItems: 'center', padding: Spacing.four }}>
        <ThemedText>Admin-siden er bare tilgjengelig på nettsiden.</ThemedText>
      </ScrollView>
    );
  }

  return (
    <ScrollView style={{ backgroundColor: theme.background }} contentContainerStyle={{ alignItems: 'center', paddingBottom: Spacing.six }}>
      <Hero />
      <View style={styles.innhold}>
        <View style={styles.rad}>
          <Text style={[styles.h2, { color: theme.text, flex: 1 }]}>Kalibreringsdashboard (Admin)</Text>
          {erAdmin ? <Chip aktiv={false} onPress={() => void hent()}>{laster ? 'Henter …' : '↻ Oppdater'}</Chip> : null}
        </View>

        {!klar ? (
          <ThemedText themeColor="textSecondary">Sjekker innlogging …</ThemedText>
        ) : !bruker ? (
          <Kort><ThemedText>Logg inn med admin-kontoen din øverst for å åpne kalibreringsdashboardet.</ThemedText></Kort>
        ) : erAdmin === false ? (
          <Kort><ThemedText>Kontoen ({bruker.epost}) har ikke admin-tilgang.</ThemedText></Kort>
        ) : (
          <>
            {feil ? <Kort><ThemedText style={{ color: '#C0392B' }}>Feil: {feil}</ThemedText></Kort> : null}

            {/* Nøkkeltall */}
            <Kort style={{ gap: Spacing.two }}>
              <Text style={[styles.h3, { color: theme.text }]}>Oppsummering ({stats.antall} føringer)</Text>
              <View style={styles.rad}>
                <View style={[styles.boks, { backgroundColor: theme.background }]}>
                  <ThemedText type="small" themeColor="textSecondary">Feste ({stats.medGrep})</ThemedText>
                  <Text style={[styles.tall, { color: theme.text }]}>{stats.god} god</Text>
                  <ThemedText type="small" themeColor="textSecondary">{stats.bakglatt} bakglatt · {stats.klabb} klabb</ThemedText>
                </View>
                <View style={[styles.boks, { backgroundColor: theme.background }]}>
                  <ThemedText type="small" themeColor="textSecondary">Glid</ThemedText>
                  <Text style={[styles.tall, { color: theme.text }]}>{stats.glidFort} fort</Text>
                  <ThemedText type="small" themeColor="textSecondary">{stats.glidOk} OK · {stats.glidTregt} tregt</ThemedText>
                </View>
                <View style={[styles.boks, { backgroundColor: theme.background }]}>
                  <ThemedText type="small" themeColor="textSecondary">Modell − målt snø ({stats.antallMalt})</ThemedText>
                  <Text style={[styles.tall, { color: theme.text }]}>{fortegn(stats.avvikAlle)}</Text>
                  <ThemedText type="small" themeColor="textSecondary">Sol ({stats.antallSol}): {fortegn(stats.avvikSol)} · Uten sol ({stats.antallSkygge}): {fortegn(stats.avvikSkygge)}</ThemedText>
                </View>
              </View>
            </Kort>

            {/* Feste per temperaturintervall */}
            <Kort style={{ gap: Spacing.two }}>
              <Text style={[styles.h3, { color: theme.text }]}>Feste per modelltemperatur</Text>
              {stats.perSone.map((s) => (
                <View key={s.navn} style={[styles.tabellRad, { borderColor: theme.border }]}>
                  <Text style={{ flex: 1, color: theme.text, fontWeight: '700' }}>{s.navn}</Text>
                  <ThemedText type="small" themeColor="textSecondary">
                    {s.n ? `${s.bakglatt} bakglatt · ${s.god} god · ${s.klabb} klabb (n=${s.n})` : 'Ingen data'}
                  </ThemedText>
                </View>
              ))}
            </Kort>

            {/* Aktive regeloverstyringer */}
            <Kort style={{ gap: Spacing.two }}>
              <Text style={[styles.h3, { color: theme.text }]}>Aktive regeloverstyringer (public.regel)</Text>
              {regler.length === 0 ? (
                <ThemedText type="small" themeColor="textSecondary">Ingen overstyringer lagret i tabellen – innebygde verdier gjelder.</ThemedText>
              ) : (
                regler.map((r) => (
                  <View key={r.id} style={[styles.tabellRad, { borderColor: theme.border }]}>
                    <Text style={{ width: 110, color: theme.text, fontWeight: '800' }}>{r.id}</Text>
                    <Text selectable style={{ flex: 1, color: theme.textSecondary, fontSize: 13 }}>{JSON.stringify(r.verdier)}</Text>
                  </View>
                ))
              )}
            </Kort>

            {/* Detaljliste */}
            <Kort style={{ gap: Spacing.two }}>
              <Text style={[styles.h3, { color: theme.text }]}>Loggføringer ({viste.length})</Text>
              <View style={styles.rad}>
                <Chip liten aktiv={filter === 'alle'} onPress={() => setFilter('alle')}>{`Alle (${logger.length})`}</Chip>
                <Chip liten aktiv={filter === 'bakglatt'} onPress={() => setFilter('bakglatt')}>{`Bakglatt (${stats.bakglatt})`}</Chip>
                <Chip liten aktiv={filter === 'klabb'} onPress={() => setFilter('klabb')}>{`Klabb (${stats.klabb})`}</Chip>
                <Chip liten aktiv={filter === 'malt'} onPress={() => setFilter('malt')}>{`Med målt snø (${stats.antallMalt})`}</Chip>
              </View>
              {viste.slice(0, 60).map((l) => {
                const m = l.modell ?? {};
                const prod = (l.produkter ?? []).map((p) => `${p.rolle}: ${p.produkt}`).join(' · ');
                return (
                  <View key={l.id} style={{ borderTopWidth: 1, borderColor: theme.border, paddingTop: 10, gap: 3 }}>
                    <Text style={{ color: theme.text, fontWeight: '700' }}>
                      {datoTekst(l.tid)} · {l.loype_navn ?? l.omrade ?? 'Ukjent'} ({l.stil ?? '–'})
                    </Text>
                    <ThemedText type="small">
                      Feste: <Text style={{ fontWeight: '700' }}>{grepTekst(l.grep)}</Text> · Glid: <Text style={{ fontWeight: '700' }}>{glidTekst(l.glid)}</Text>
                      {l.snotemp_malt !== null ? ` · Målt snø: ${fmt(l.snotemp_malt)} °C` : ''}
                      {l.lufttemp_malt !== null ? ` · Målt luft: ${fmt(l.lufttemp_malt)} °C` : ''}
                    </ThemedText>
                    {prod ? <ThemedText type="small" themeColor="textSecondary">{prod}</ThemedText> : null}
                    <ThemedText type="small" themeColor="textSecondary">
                      Modell: tSnitt {fmt(tall(m.tSnitt))} °C · tLuft {fmt(tall(m.tLuft))} · tSol {fmt(tall(m.tSol))} · tUtstr {fmt(tall(m.tUtstr))} · skarphet {fmt(tall(m.skarphet), 0)}
                    </ThemedText>
                    {l.kommentar ? <ThemedText type="small" style={{ fontStyle: 'italic' }}>«{l.kommentar}»</ThemedText> : null}
                  </View>
                );
              })}
            </Kort>
          </>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  innhold: { width: '100%', maxWidth: MaxContentWidth, paddingHorizontal: Spacing.three, gap: Spacing.three, marginTop: Spacing.two },
  rad: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two, alignItems: 'center' },
  h2: { fontSize: 24, fontWeight: '800' },
  h3: { fontSize: 17, fontWeight: '700' },
  boks: { flex: 1, minWidth: 180, padding: 12, borderRadius: 14, gap: 4 },
  tall: { fontSize: 22, fontWeight: '800' },
  tabellRad: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: 1, paddingTop: 8, gap: 8 },
});
