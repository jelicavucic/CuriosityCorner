import { useRouter } from 'expo-router';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** Zaglavlje igre: okruglo dugme Nazad, naslov u žutoj pločici, čipovi s podacima i uputa djetetu. */
export function IgraZaglavlje({ naslov, chipovi = [], uputa, probno }: {
  naslov: string;
  chipovi?: string[];
  uputa?: string;
  probno?: boolean;
}) {
  const router = useRouter();
  const { top } = useSafeAreaInsets();
  return (
    <View style={[styles.okvir, { paddingTop: top + 10 }]}>
      <View style={styles.red}>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Nazad" style={styles.nazad}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}>
          <Text style={styles.nazadTekst}>‹</Text>
        </TouchableOpacity>
        <View style={styles.naslovPlocica}>
          <Text accessibilityRole="header" numberOfLines={1} style={styles.naslov}>{naslov}</Text>
        </View>
        <View style={styles.razmak} />
      </View>
      {chipovi.length > 0 && (
        <View style={styles.chipovi}>
          {chipovi.map((chip) => (
            <View key={chip} style={styles.chip}><Text style={styles.chipTekst}>{chip}</Text></View>
          ))}
        </View>
      )}
      {uputa && <Text style={styles.uputa}>{uputa}</Text>}
      {probno && <Text style={styles.probno}>Probni podaci</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  okvir: { paddingHorizontal: 14, alignItems: 'center', gap: 8 },
  red: { flexDirection: 'row', alignItems: 'center', gap: 10, width: '100%' },
  nazad: {
    width: 44, height: 44, borderRadius: 22, backgroundColor: '#F2F58C', borderWidth: 2, borderColor: '#f1e27a',
    alignItems: 'center', justifyContent: 'center',
  },
  nazadTekst: { color: '#472c50', fontSize: 32, lineHeight: 36, fontFamily: 'Baloo2_700Bold' },
  naslovPlocica: {
    flex: 1, backgroundColor: '#F2F58C', borderRadius: 30, borderWidth: 2, borderColor: '#f1e27a',
    paddingVertical: 6, paddingHorizontal: 16, alignItems: 'center',
  },
  naslov: { color: '#472c50', fontSize: 24, fontFamily: 'Baloo2_700Bold' },
  razmak: { width: 44 },
  chipovi: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' },
  chip: { backgroundColor: '#ffffffe6', borderRadius: 14, paddingVertical: 3, paddingHorizontal: 12 },
  chipTekst: { color: '#472c50', fontSize: 13, fontFamily: 'Baloo2_700Bold' },
  uputa: { color: '#472c50', fontSize: 16, fontFamily: 'Baloo2_400Regular', textAlign: 'center' },
  probno: { color: '#60646C', fontSize: 12, fontFamily: 'Baloo2_400Regular' },
});
