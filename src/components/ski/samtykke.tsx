import { useEffect, useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import { lesSamtykke, settSamtykke } from '@/data/analytics';

/** Samtykkebanner for statistikk (Google Analytics), bare på nettsiden. Vises til brukeren har valgt, og valget huskes i nettleseren. */
export function Samtykkebanner() {
  const [vis, setVis] = useState(false);
  useEffect(() => { if (Platform.OS === 'web' && lesSamtykke() === null) setVis(true); }, []); // les i effekt, ikke ved oppstart (hydrering)
  if (Platform.OS !== 'web' || !vis) return null;
  const velg = (v: 'ja' | 'nei') => { settSamtykke(v); setVis(false); };
  return (
    <View
      accessibilityRole="alert"
      style={{ position: 'absolute' as 'absolute', left: 12, right: 12, bottom: 12, zIndex: 1000, backgroundColor: '#12386B', borderRadius: 14, padding: 14, maxWidth: 560, alignSelf: 'center', boxShadow: '0 4px 18px rgba(0,0,0,0.35)' } as object}>
      <Text style={{ color: '#FFFFFF', fontSize: 14, lineHeight: 20 }}>
        Kan vi bruke Google Analytics til å se hvor mange som bruker nettsiden? Det gir oss anonym statistikk, ingen annonser. Les mer i{' '}
        <Text accessibilityRole="link" onPress={() => globalThis.open?.('/app/personvern.html', '_blank')} style={{ textDecorationLine: 'underline' }}>personvernerklæringen</Text>.
      </Text>
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
        <Pressable accessibilityRole="button" onPress={() => velg('ja')} style={{ backgroundColor: '#FFFFFF', borderRadius: 10, paddingVertical: 10, paddingHorizontal: 18 }}>
          <Text style={{ color: '#12386B', fontWeight: '700' }}>Godta</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => velg('nei')} style={{ borderWidth: 1, borderColor: '#FFFFFF', borderRadius: 10, paddingVertical: 10, paddingHorizontal: 18 }}>
          <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>Avslå</Text>
        </Pressable>
      </View>
    </View>
  );
}
