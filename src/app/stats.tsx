import { useCallback, useEffect, useState } from 'react';
import { Platform, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Hero } from '@/components/ski/hero';
import { Chip, Kort } from '@/components/ski/ui';
import { ThemedText } from '@/components/themed-text';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { neon } from '@/data/neon';
import { usePremium } from '@/data/premium';
import { useTheme } from '@/hooks/use-theme';

type Stats = {
  totalt: number;
  per_kilde: { kilde: string; antall: number }[];
  per_dag: { dag: string; kilde: string; antall: number }[];
  sider: { sti: string; antall: number }[];
  kampanjer: { kilde: string; medium: string; kampanje: string; innhold: string; antall: number }[];
  siste_facebook: { tid: string; sti: string; kampanje: string; innhold: string; enhet: string; fbclid: boolean }[];
  enheter: { enhet: string; antall: number }[];
  appvisninger: { dag: string; antall: number }[];
};

type GaData = { feil?: string; per_dag: { dag: string; brukere: number; okter: number; visninger: number }[]; kilder: { kilde: string; okter: number; brukere: number }[]; sider: { side: string; visninger: number; brukere: number }[]; land?: Gr[]; byer?: Gr[]; enheter?: Gr[]; ny_gjenbruk?: Gr[]; nedlastinger?: { navn: string; antall: number }[]; aktive_na?: number };
type Gr = { navn: string; okter: number; brukere: number };
type ScGr = { navn: string } & ScRad;
type ScRad = { klikk: number; visninger: number; ctr: number; posisjon: number };
type ScData = { feil?: string; site: string; per_dag: ({ dag: string } & ScRad)[]; sok: ({ sok: string } & ScRad)[]; sider: ({ side: string } & ScRad)[]; lav_ctr?: ({ sok: string } & ScRad)[]; omrader?: ({ side: string } & ScRad)[]; land?: ScGr[]; enheter?: ScGr[]; sitemaps?: { side: string; sendt: number; indeksert: number; feil: number; advarsler: number; sist: string | null }[] };
type Ekstern = { ga?: { hentet: string; data: GaData }; sc?: { hentet: string; data: ScData } };

type Nedlast = { ios_facebook: number; ios_nettside: number; android_facebook: number; android_nettside: number };

const PERIODER = [7, 30, 90] as const;
const tidTekst = (iso: string) =>
  new Intl.DateTimeFormat('nb-NO', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Oslo' }).format(Date.parse(iso));
const dagTekst = (d: string) => new Intl.DateTimeFormat('nb-NO', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(Date.parse(`${d}T00:00:00Z`));

/** Admin: besøk og klikk fra Facebook m.m. (tabellen besok i Neon, via funksjonen stats_besok). Nås også på skiglede.sandvold.as/stats/. */
export default function StatsSide() {
  const theme = useTheme();
  const { klar, bruker } = usePremium();
  const [dager, setDager] = useState<number>(30);
  const [data, setData] = useState<Stats | null>(null);
  const [nedlast, setNedlast] = useState<Nedlast | null>(null);
  const [ekstern, setEkstern] = useState<Ekstern>({});
  const [laster, setLaster] = useState(false);
  const [feil, setFeil] = useState('');
  const [ikkeAdmin, setIkkeAdmin] = useState(false);

  const hent = useCallback(async () => {
    if (Platform.OS !== 'web' || !bruker) return;
    setLaster(true);
    setFeil('');
    setIkkeAdmin(false);
    try {
      const { data: d, error } = await neon().rpc('stats_besok', { p_dager: dager });
      if (error) throw error;
      setData(d as Stats);
      const nl = await neon().rpc('stats_nedlast', { p_dager: dager });
      if (!nl.error && nl.data) setNedlast(nl.data as Nedlast);
      const ext = await neon().rpc('stats_ekstern');
      if (!ext.error && ext.data) setEkstern(ext.data as Ekstern);
    } catch (e) {
      const m = String((e as Error)?.message ?? e);
      if (/ikke admin/i.test(m)) setIkkeAdmin(true);
      else setFeil(m);
    } finally {
      setLaster(false);
    }
  }, [bruker, dager]);

  useEffect(() => {
    if (klar && bruker && Platform.OS === 'web') void hent();
  }, [klar, bruker, hent]);

  const antallFor = (k: string) => data?.per_kilde.find((x) => x.kilde === k)?.antall ?? 0;
  const dagerListe = data ? [...new Set(data.per_dag.map((r) => r.dag))].sort() : [];
  const maks = Math.max(1, ...dagerListe.map((d) => data!.per_dag.filter((r) => r.dag === d).reduce((s, r) => s + r.antall, 0)));

  return (
    <ScrollView style={{ backgroundColor: theme.background }} contentContainerStyle={{ alignItems: 'center', paddingBottom: Spacing.six }}>
      <Hero />
      <View style={styles.innhold}>
        <View style={styles.rad}>
          <Text style={[styles.h2, { color: theme.text, flex: 1 }]}>Statistikk (admin)</Text>
          {PERIODER.map((p) => (
            <Chip key={p} aktiv={dager === p} onPress={() => setDager(p)}>{`${p} dager`}</Chip>
          ))}
          <Chip aktiv={false} onPress={() => void hent()}>{laster ? 'Henter …' : '↻ Oppdater'}</Chip>
        </View>

        {!klar ? (
          <ThemedText themeColor="textSecondary">Sjekker innlogging …</ThemedText>
        ) : !bruker ? (
          <Kort><ThemedText>Logg inn med admin-kontoen din øverst for å se statistikken.</ThemedText></Kort>
        ) : ikkeAdmin ? (
          <Kort><ThemedText>Kontoen ({bruker.epost}) har ikke admin-tilgang.</ThemedText></Kort>
        ) : (
          <>
            {feil ? <Kort><ThemedText style={{ color: '#C0392B' }}>Feil: {feil}</ThemedText></Kort> : null}
            {data ? (
              <>
                <Kort style={{ gap: Spacing.two }}>
                  <Text style={[styles.h3, { color: theme.text }]}>Oversikt, siste {dager} dager</Text>
                  <View style={styles.rad}>
                    <Boks tittel="Fra Facebook" verdi={antallFor('facebook')} />
                    <Boks tittel="Alle besøk" verdi={data.totalt} />
                    <Boks tittel="Google" verdi={antallFor('google')} />
                    <Boks tittel="Direkte" verdi={antallFor('direkte')} />
                  </View>
                  <ThemedText type="small" themeColor="textSecondary">
                    Ett besøk telles én gang per side per økt. Facebook gjenkjennes på fbclid, utm_source=facebook eller henviser. Ingen cookies, IP eller bruker-ID lagres.
                  </ThemedText>
                </Kort>

                <Kort style={{ gap: Spacing.two }}>
                  <Text style={[styles.h3, { color: theme.text }]}>Klikk på nedlastingslenkene, siste {dager} dager</Text>
                  <View style={styles.rad}>
                    <Boks tittel="App Store fra Facebook" verdi={nedlast?.ios_facebook ?? 0} />
                    <Boks tittel="Google Play fra Facebook" verdi={nedlast?.android_facebook ?? 0} />
                  </View>
                  <View style={styles.rad}>
                    <Boks tittel="App Store fra nettsiden" verdi={nedlast?.ios_nettside ?? 0} />
                    <Boks tittel="Google Play fra nettsiden" verdi={nedlast?.android_nettside ?? 0} />
                  </View>
                  <ThemedText type="small" themeColor="textSecondary">Klikk på lenkene, ikke fullførte nedlastinger. «Nettsiden» er knappene på forsiden og områdesidene.</ThemedText>
                </Kort>

                <Kort style={{ gap: 6 }}>
                  <Text style={[styles.h3, { color: theme.text }]}>Kilder</Text>
                  {data.per_kilde.length === 0 ? <ThemedText themeColor="textSecondary">Ingen besøk logget ennå.</ThemedText> : null}
                  {data.per_kilde.map((r) => (
                    <View key={r.kilde} style={[styles.tabellRad, { borderTopColor: theme.backgroundSelected }]}>
                      <ThemedText>{r.kilde}</ThemedText>
                      <ThemedText>{r.antall}</ThemedText>
                    </View>
                  ))}
                </Kort>

                <Kort style={{ gap: 6 }}>
                  <Text style={[styles.h3, { color: theme.text }]}>Per dag</Text>
                  {dagerListe.length === 0 ? <ThemedText themeColor="textSecondary">Ingen data.</ThemedText> : null}
                  {dagerListe.map((d) => {
                    const rader = data.per_dag.filter((r) => r.dag === d);
                    const sum = rader.reduce((s, r) => s + r.antall, 0);
                    const fb = rader.filter((r) => r.kilde === 'facebook').reduce((s, r) => s + r.antall, 0);
                    return (
                      <View key={d} style={styles.dagRad}>
                        <ThemedText type="small" style={{ width: 56 }}>{dagTekst(d)}</ThemedText>
                        <View style={{ flex: 1, height: 14, flexDirection: 'row' }}>
                          <View style={{ width: `${((sum - fb) / maks) * 100}%`, backgroundColor: '#8FB4E3', borderTopLeftRadius: 4, borderBottomLeftRadius: 4 }} />
                          <View style={{ width: `${(fb / maks) * 100}%`, backgroundColor: '#1877F2', borderTopRightRadius: 4, borderBottomRightRadius: 4 }} />
                        </View>
                        <ThemedText type="small" style={{ width: 70, textAlign: 'right' }}>{sum}{fb ? ` (${fb} FB)` : ''}</ThemedText>
                      </View>
                    );
                  })}
                  <ThemedText type="small" themeColor="textSecondary">Mørk blå = Facebook, lys = andre kilder.</ThemedText>
                </Kort>

                <Kort style={{ gap: 6 }}>
                  <Text style={[styles.h3, { color: theme.text }]}>Kampanjer og lenker</Text>
                  {data.kampanjer.length === 0 ? <ThemedText themeColor="textSecondary">Ingen kampanjer ennå. Bruk lenker med ?utm_source=facebook&utm_campaign=navn.</ThemedText> : null}
                  {data.kampanjer.map((r, i) => (
                    <View key={i} style={[styles.tabellRad, { borderTopColor: theme.backgroundSelected }]}>
                      <ThemedText type="small" style={{ flex: 1 }}>{[r.kilde, r.medium, r.kampanje, r.innhold].filter(Boolean).join(' / ')}</ThemedText>
                      <ThemedText>{r.antall}</ThemedText>
                    </View>
                  ))}
                </Kort>

                <Kort style={{ gap: 6 }}>
                  <Text style={[styles.h3, { color: theme.text }]}>Siste klikk fra Facebook</Text>
                  {data.siste_facebook.length === 0 ? <ThemedText themeColor="textSecondary">Ingen ennå.</ThemedText> : null}
                  {data.siste_facebook.map((r, i) => (
                    <View key={i} style={[styles.tabellRad, { borderTopColor: theme.backgroundSelected }]}>
                      <ThemedText type="small">{tidTekst(r.tid)}</ThemedText>
                      <ThemedText type="small" style={{ flex: 1 }}>{r.sti}{r.innhold ? ` · ${r.innhold}` : ''}{r.kampanje ? ` · ${r.kampanje}` : ''}</ThemedText>
                      <ThemedText type="small" themeColor="textSecondary">{r.enhet}</ThemedText>
                    </View>
                  ))}
                </Kort>

                <Kort style={{ gap: 6 }}>
                  <Text style={[styles.h3, { color: theme.text }]}>Sider og enheter</Text>
                  {data.sider.map((r) => (
                    <View key={r.sti} style={[styles.tabellRad, { borderTopColor: theme.backgroundSelected }]}>
                      <ThemedText type="small" style={{ flex: 1 }}>{r.sti}</ThemedText>
                      <ThemedText>{r.antall}</ThemedText>
                    </View>
                  ))}
                  <ThemedText type="small" themeColor="textSecondary">Enheter: {data.enheter.map((e) => `${e.enhet} ${e.antall}`).join(' · ') || '–'}</ThemedText>
                  <ThemedText type="small" themeColor="textSecondary">Visninger inne i appen (den eldre telleren): {data.appvisninger.reduce((s, r) => s + r.antall, 0)}</ThemedText>
                </Kort>

                <Kort style={{ gap: 6 }}>
                  <Text style={[styles.h3, { color: theme.text }]}>Google Analytics (siste 30 dager)</Text>
                  {!ekstern.ga ? <ThemedText type="small" themeColor="textSecondary">Ikke hentet ennå. Jobben «Hent Analytics og Search Console» kjører daglig i GitHub.</ThemedText> : ekstern.ga.data.feil ? (
                    <ThemedText type="small" style={{ color: '#C0392B' }}>Feil ved henting: {ekstern.ga.data.feil}</ThemedText>
                  ) : (
                    <>
                      <View style={styles.rad}>
                        <Boks tittel="Brukere" verdi={ekstern.ga.data.per_dag.reduce((s, r) => s + r.brukere, 0)} />
                        <Boks tittel="Økter" verdi={ekstern.ga.data.per_dag.reduce((s, r) => s + r.okter, 0)} />
                        <Boks tittel="Sidevisninger" verdi={ekstern.ga.data.per_dag.reduce((s, r) => s + r.visninger, 0)} />
                      </View>
                      {ekstern.ga.data.kilder.map((r) => (
                        <View key={r.kilde} style={[styles.tabellRad, { borderTopColor: theme.backgroundSelected }]}>
                          <ThemedText type="small" style={{ flex: 1 }}>{r.kilde}</ThemedText>
                          <ThemedText type="small">{r.okter} økter</ThemedText>
                        </View>
                      ))}
                      <Gruppe tittel="Aktive akkurat nå" rader={[[String(ekstern.ga.data.aktive_na ?? 0), '']]} />
                      <Gruppe tittel="Nedlastingsknapper (klikk)" rader={(ekstern.ga.data.nedlastinger ?? []).map((r) => [r.navn === 'ios' ? 'App Store' : r.navn === 'android' ? 'Google Play' : r.navn, String(r.antall)])} tom="Ingen klikk ennå (krever samtykke til informasjonskapsler)." />
                      <Gruppe tittel="Land" rader={(ekstern.ga.data.land ?? []).map((r) => [r.navn, `${r.okter} økter`])} />
                      <Gruppe tittel="By" rader={(ekstern.ga.data.byer ?? []).map((r) => [r.navn, `${r.okter} økter`])} />
                      <Gruppe tittel="Enhet" rader={(ekstern.ga.data.enheter ?? []).map((r) => [r.navn, `${r.okter} økter`])} />
                      <Gruppe tittel="Nye mot tilbakevendende" rader={(ekstern.ga.data.ny_gjenbruk ?? []).map((r) => [r.navn, `${r.brukere} brukere`])} />
                      <ThemedText type="small" themeColor="textSecondary">Hentet {tidTekst(ekstern.ga.hentet)}. Analytics teller bare de som har sagt ja til informasjonskapsler, så tallene er lavere enn egen telling over.</ThemedText>
                    </>
                  )}
                </Kort>

                <Kort style={{ gap: 6 }}>
                  <Text style={[styles.h3, { color: theme.text }]}>Google-søk (Search Console)</Text>
                  {!ekstern.sc ? <ThemedText type="small" themeColor="textSecondary">Ikke hentet ennå.</ThemedText> : ekstern.sc.data.feil ? (
                    <ThemedText type="small" style={{ color: '#C0392B' }}>Feil ved henting: {ekstern.sc.data.feil}</ThemedText>
                  ) : (
                    <>
                      <View style={styles.rad}>
                        <Boks tittel="Klikk fra søk" verdi={ekstern.sc.data.per_dag.reduce((s, r) => s + r.klikk, 0)} />
                        <Boks tittel="Visninger i søk" verdi={ekstern.sc.data.per_dag.reduce((s, r) => s + r.visninger, 0)} />
                      </View>
                      {ekstern.sc.data.sok.map((r) => (
                        <View key={r.sok} style={[styles.tabellRad, { borderTopColor: theme.backgroundSelected }]}>
                          <ThemedText type="small" style={{ flex: 1 }}>{r.sok}</ThemedText>
                          <ThemedText type="small">{r.klikk} klikk · {r.visninger} vis. · pos. {String(r.posisjon).replace('.', ',')}</ThemedText>
                        </View>
                      ))}
                      <Gruppe tittel="Mange visninger, få klikk (forbedre tittel/beskrivelse)" rader={(ekstern.sc.data.lav_ctr ?? []).map((r) => [r.sok, `${r.visninger} vis. · ${String(r.ctr).replace('.', ',')} % · pos. ${String(r.posisjon).replace('.', ',')}`])} tom="Ingen ennå." />
                      <Gruppe tittel="Områdesider i søk" rader={(ekstern.sc.data.omrader ?? []).map((r) => [r.side.replace(/^https?:\/\/[^/]+/, ''), `${r.klikk} klikk · ${r.visninger} vis.`])} tom="Ingen områdesider i søk ennå." />
                      <Gruppe tittel="Land" rader={(ekstern.sc.data.land ?? []).map((r) => [r.navn.toUpperCase(), `${r.klikk} klikk · ${r.visninger} vis.`])} />
                      <Gruppe tittel="Enhet" rader={(ekstern.sc.data.enheter ?? []).map((r) => [r.navn.toLowerCase(), `${r.klikk} klikk · ${r.visninger} vis.`])} />
                      <Gruppe tittel="Sitemap (sendt inn / indeksert)" rader={(ekstern.sc.data.sitemaps ?? []).map((r) => [r.side.replace(/^https?:\/\/[^/]+/, ''), `${r.sendt} / ${r.indeksert}${r.feil ? ` · ${r.feil} feil` : ''}`])} tom="Ingen sitemap sendt inn i Search Console ennå." />
                      <ThemedText type="small" themeColor="textSecondary">Hentet {tidTekst(ekstern.sc.hentet)}. Search Console henger 2 dager etter.</ThemedText>
                    </>
                  )}
                </Kort>
              </>
            ) : null}
          </>
        )}
      </View>
    </ScrollView>
  );
}

function Gruppe({ tittel, rader, tom }: { tittel: string; rader: [string, string][]; tom?: string }) {
  const theme = useTheme();
  if (rader.length === 0 && !tom) return null;
  return (
    <View style={{ gap: 4, marginTop: 8 }}>
      <Text style={[styles.h3, { color: theme.text, fontSize: 14 }]}>{tittel}</Text>
      {rader.length === 0 ? <ThemedText type="small" themeColor="textSecondary">{tom}</ThemedText> : null}
      {rader.map(([a, b], i) => (
        <View key={i} style={[styles.tabellRad, { borderTopColor: theme.backgroundSelected }]}>
          <ThemedText type="small" style={{ flex: 1 }}>{a}</ThemedText>
          {b ? <ThemedText type="small">{b}</ThemedText> : null}
        </View>
      ))}
    </View>
  );
}

function Boks({ tittel, verdi }: { tittel: string; verdi: number }) {
  const theme = useTheme();
  return (
    <View style={[styles.boks, { backgroundColor: theme.background }]}>
      <ThemedText type="small" themeColor="textSecondary">{tittel}</ThemedText>
      <Text style={[styles.tall, { color: theme.text }]}>{verdi}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  innhold: { width: '100%', maxWidth: MaxContentWidth, paddingHorizontal: Spacing.three, gap: Spacing.three, marginTop: Spacing.two },
  rad: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two, alignItems: 'center' },
  h2: { fontSize: 24, fontWeight: '800' },
  h3: { fontSize: 17, fontWeight: '700' },
  boks: { flex: 1, minWidth: 130, padding: 12, borderRadius: 14, gap: 4 },
  tall: { fontSize: 24, fontWeight: '800' },
  tabellRad: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: 1, paddingTop: 8, gap: 8 },
  dagRad: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
