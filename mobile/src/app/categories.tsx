import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Image, ImageBackground, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

type Kategorija = { id: number; naziv: string; idNadkategorije: number | null };
const apiUrl = process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, '');

// Slike su dio aplikacije; nazivi i hijerarhija dolaze iz baze.
const slike: Record<string, number> = {
  'Matematika': require('../../assets/images/matematika.png'),
  'Svijet oko nas': require('../../assets/images/svijetOkoNas.png'),
  'Bajke': require('../../assets/images/bajke.png'),
  'ABC': require('../../assets/images/abc.png'),
  'Logika': require('../../assets/images/logika.png'),
  'Životinje': require('../../assets/images/zivotinje.png'),
  'Geografija': require('../../assets/images/geografija.png'),
  'Priroda': require('../../assets/images/priroda.png'),
  'Brojevi i računanje': require('../../assets/images/mathIcon.png'),
  'Geometrija': require('../../assets/images/geoSvemir.png'),
  'Mozgalice': require('../../assets/images/mozgalice.png'),
  'Audio bajke': require('../../assets/images/slusanjeBajki.png'),
  'Čitanje bajki': require('../../assets/images/citanjeBajki.png'),
  'Slovo po slovo': require('../../assets/images/slovoPoSlovo.png'),
  'Jezička avantura': require('../../assets/images/jezicnaAvantura.png'),
  'Galaksija gramatike': require('../../assets/images/galaksijaGramatike.png'),
};
const podrazumijevanaSlika = require('../../assets/images/test.png');
const boje = ['#F4A261', '#457cd6', '#3bbe53', '#ed7379', '#FCD0C5'];

export default function CategoriesScreen() {
  const router = useRouter();
  const { roditeljId } = useLocalSearchParams<{ roditeljId?: string }>();
  const [kategorije, setKategorije] = useState<Kategorija[]>([]);
  const [ucitavanje, setUcitavanje] = useState(true);
  const [greska, setGreska] = useState('');

  const ucitaj = useCallback(async (signal?: AbortSignal) => {
    setUcitavanje(true);
    setGreska('');
    try {
      if (!apiUrl) throw new Error('Adresa servera nije podešena.');
      const odgovor = await fetch(`${apiUrl}/api/kategorije`, { signal });
      if (!odgovor.ok) throw new Error('Server nije vratio kategorije.');
      const podaci: Kategorija[] = await odgovor.json();
      if (!Array.isArray(podaci)) throw new Error('Neispravni podaci.');
      if (!signal?.aborted) setKategorije(podaci);
    } catch {
      if (!signal?.aborted) setGreska('Ne možemo učitati kategorije. Provjeri vezu sa serverom.');
    } finally {
      if (!signal?.aborted) setUcitavanje(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void ucitaj(controller.signal);
    return () => controller.abort();
  }, [ucitaj]);

  const roditelj = roditeljId ? kategorije.find(k => String(k.id) === roditeljId) : undefined;
  const prikazane = kategorije.filter(k => roditeljId ? String(k.idNadkategorije) === roditeljId : k.idNadkategorije == null);

  const izaberi = (kategorija: Kategorija) => {
    if (kategorije.some(k => k.idNadkategorije === kategorija.id)) {
      router.push({ pathname: '/categories', params: { roditeljId: String(kategorija.id) } });
    } else {
      router.push({ pathname: '/igrice', params: { kategorijaId: String(kategorija.id), naziv: kategorija.naziv } });
    }
  };

  const nazad = () => {
    if (router.canGoBack()) {
      router.back();
    } else if (roditelj?.idNadkategorije != null) {
      router.replace({ pathname: '/categories', params: { roditeljId: String(roditelj.idNadkategorije) } });
    } else if (roditeljId) {
      router.replace('/categories');
    } else {
      router.replace('/login');
    }
  };

  return (
    <ImageBackground source={require('../../assets/images/pozadina.png')} resizeMode="cover" style={styles.background}>
      <View style={styles.overlay}>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Nazad" style={styles.backButton} onPress={nazad}>
          <Image source={require('../../assets/images/back.png')} style={styles.backIcon} resizeMode="contain" />
        </TouchableOpacity>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Početna" style={styles.menuButton} onPress={() => router.push('/')}>
          <Image source={require('../../assets/images/menu.png')} style={styles.menuIcon} resizeMode="contain" />
        </TouchableOpacity>
        <Text style={styles.title}>{roditelj?.naziv ?? (roditeljId ? 'Oblasti' : 'Kategorije')}</Text>
        {ucitavanje ? <ActivityIndicator size="large" color="#238a7b" style={styles.loading} /> :
          greska ? <View style={styles.messageBox}><Text style={styles.message}>{greska}</Text><TouchableOpacity onPress={() => void ucitaj()}><Text style={styles.retry}>Pokušaj ponovo</Text></TouchableOpacity></View> :
          roditeljId && !roditelj ? <Text style={styles.message}>Ova kategorija više nije dostupna.</Text> :
          <ScrollView contentContainerStyle={styles.list}>
            {prikazane.length === 0 ? <Text style={styles.message}>Ovdje još nema kategorija.</Text> : prikazane.map((k, index) => (
              <TouchableOpacity key={k.id} accessibilityRole="button" accessibilityLabel={k.naziv} onPress={() => izaberi(k)} style={styles.item}>
                <View style={[styles.circle, { borderColor: boje[index % boje.length] }]}>
                  <Image source={slike[k.naziv] ?? podrazumijevanaSlika} style={styles.image} resizeMode="contain" />
                </View>
                <Text style={[styles.label, { color: boje[index % boje.length] }]}>{k.naziv}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>}
      </View>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  background: { flex: 1, width: '100%', height: '100%' },
  overlay: { flex: 1, alignItems: 'center' },
  backButton: { position: 'absolute', top: 67, right: -14, zIndex: 1 },
  backIcon: { height: 50, width: 100 },
  menuButton: { position: 'absolute', top: 50, left: -35, zIndex: 1 },
  menuIcon: { height: 90, width: 150 },
  title: { marginTop: 150, maxWidth: '90%', backgroundColor: '#FCD0C5', paddingVertical: 5, paddingHorizontal: 30, borderRadius: 40, color: '#F2F58C', fontSize: 34, fontFamily: 'Baloo2_700Bold', textAlign: 'center', textShadowColor: '#1d2427', textShadowOffset: { width: 2, height: 1 }, textShadowRadius: 3 },
  list: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 16, paddingTop: 60, paddingHorizontal: 15, paddingBottom: 50 },
  item: { width: 145, alignItems: 'center', marginBottom: 18 },
  circle: { width: 120, height: 120, borderRadius: 60, borderWidth: 4, backgroundColor: '#F2F58C', justifyContent: 'center', alignItems: 'center' },
  image: { width: 110, height: 110 },
  label: { marginTop: 3, fontSize: 17, fontFamily: 'Baloo2_700Bold', textAlign: 'center', textShadowOffset: { width: 2, height: 1 }, textShadowRadius: 3, textShadowColor: '#e0ecbe' },
  loading: { marginTop: 60 },
  messageBox: { marginTop: 60, alignItems: 'center', paddingHorizontal: 20 },
  message: { marginTop: 20, color: '#285F56', textAlign: 'center', fontSize: 16 },
  retry: { marginTop: 15, color: '#285F56', fontFamily: 'Baloo2_700Bold' },
});
