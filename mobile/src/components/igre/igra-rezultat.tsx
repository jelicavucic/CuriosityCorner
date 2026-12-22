import { useRouter } from 'expo-router';
import { ImageBackground, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** Završni ekran aktivnosti: pehar, poruka, osvojeni bodovi i dugme Nazad. */
export function IgraRezultat({ naslov, poruka, bodovi, maksimum }: {
  naslov: string;
  poruka: string;
  bodovi: number;
  maksimum: number;
}) {
  const router = useRouter();
  const { top } = useSafeAreaInsets();
  return (
    <ImageBackground source={require('../../../assets/images/pozadinaBajke.png')} resizeMode="cover"
      style={styles.ekran} imageStyle={styles.slika} accessibilityViewIsModal>
    <View style={[styles.sadrzaj, { paddingTop: top + 14 }]}>
      <View style={styles.naslovPlocica}><Text style={styles.naslov}>{naslov}</Text></View>
      <View style={styles.kartica}>
        <Text style={styles.pehar} accessibilityElementsHidden>🏆</Text>
        <Text style={styles.poruka}>{poruka}</Text>
        <Text style={styles.oznaka}>Osvojeni bodovi</Text>
        <Text style={styles.bodovi}>{bodovi} / {maksimum}</Text>
      </View>
      <TouchableOpacity accessibilityRole="button" style={styles.nazad}
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}>
        <Text style={styles.nazadTekst}>Nazad</Text>
      </TouchableOpacity>
    </View>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  ekran: {
    position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, width: '100%', height: '100%', backgroundColor: '#9fe3cd', zIndex: 20,
  },
  slika: { width: '100%', height: '100%' },
  sadrzaj: { flex: 1, alignItems: 'center', paddingHorizontal: 20, gap: 14, width: '100%' },
  naslovPlocica: {
    alignSelf: 'center', width: '100%', maxWidth: 700, backgroundColor: '#F2F58C', borderRadius: 30, borderWidth: 2, borderColor: '#f1e27a',
    paddingVertical: 12, alignItems: 'center',
  },
  naslov: { color: '#472c50', fontSize: 24, fontFamily: 'Baloo2_700Bold' },
  kartica: {
    alignSelf: 'center', width: '100%', maxWidth: 700, backgroundColor: '#fffffff2', borderRadius: 24, borderWidth: 2, borderColor: '#f1e27a',
    padding: 22, alignItems: 'center', gap: 6,
  },
  pehar: { fontSize: 52 },
  poruka: { color: '#472c50', fontSize: 22, fontFamily: 'Baloo2_700Bold', textAlign: 'center' },
  oznaka: { color: '#60646C', fontSize: 14, fontFamily: 'Baloo2_400Regular', marginTop: 8 },
  bodovi: { color: '#472c50', fontSize: 40, fontFamily: 'Baloo2_700Bold' },
  nazad: {
    backgroundColor: '#F2F58C', borderRadius: 30, borderWidth: 2, borderColor: '#f1e27a',
    paddingVertical: 10, paddingHorizontal: 50,
  },
  nazadTekst: { color: '#472c50', fontSize: 22, fontFamily: 'Baloo2_700Bold' },
});
