import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { dohvatiLokalniProfil, najboljiBodoviPoAktivnosti, obrisiLokalneRezultate, type LokalniProfil } from '../lib/lokalni-rezultati';

type Igrica = { id: number; idKategorije: number; naziv: string; opis: string | null; status: string };
type Nivo = { id: number; idIgrice: number; redniBroj: number; naziv: string; bodoviZaOtkljucavanje: number };
type Aktivnost = { id: number; idNivoa: number; idTipa: number; redniBroj: number; uputstvo: string; brojBodova: number };
type TipAktivnosti = { id: number; oznaka: string };

const apiUrl = process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, '');

export default function IgriceScreen() {
  const router = useRouter();
  const { kategorijaId, naziv, igricaId } = useLocalSearchParams<{ kategorijaId: string; naziv: string; igricaId?: string }>();
  const [igrice, setIgrice] = useState<Igrica[]>([]);
  const [nivoi, setNivoi] = useState<Nivo[]>([]);
  const [odabrana, setOdabrana] = useState<Igrica | null>(null);
  const [ucitavanje, setUcitavanje] = useState(true);
  const [greska, setGreska] = useState<string | null>(null);
  const [odabraniNivo, setOdabraniNivo] = useState<Nivo | null>(null);
  const [aktivnosti, setAktivnosti] = useState<Aktivnost[]>([]);
  const [tipovi, setTipovi] = useState<TipAktivnosti[]>([]);
  const [profil, setProfil] = useState<LokalniProfil | null>(null);
  const [bodoviPoAktivnosti, setBodoviPoAktivnosti] = useState<Record<string, number>>({});
  const [stanjeNapretka, setStanjeNapretka] = useState<'ucitava' | 'spremno' | 'greska'>('ucitava');
  const [potvrdaBrisanja, setPotvrdaBrisanja] = useState(false);
  const [brisanje, setBrisanje] = useState(false);
  const [porukaBrisanja, setPorukaBrisanja] = useState('');

  // Ponovno čitamo nakon povratka iz igre jer se rezultat mogao promijeniti.
  useFocusEffect(useCallback(() => {
    let aktivan = true;
    setStanjeNapretka('ucitava');
    dohvatiLokalniProfil().then(async odabrani => {
      if (!aktivan) return;
      setProfil(odabrani);
      const bodovi = odabrani && apiUrl ? await najboljiBodoviPoAktivnosti(odabrani, apiUrl) : {};
      if (aktivan) {
        setBodoviPoAktivnosti(bodovi);
        setStanjeNapretka('spremno');
      }
    }).catch(() => { if (aktivan) setStanjeNapretka('greska'); });
    return () => { aktivan = false; };
  }, []));

  const ucitaj = useCallback(async (signal?: AbortSignal) => {
    setUcitavanje(true);
    setGreska(null);
    try {
      if (!apiUrl) throw new Error('Nedostaje adresa servera.');
      const [odgovorIgrice, odgovorNivoi, odgovorAktivnosti, odgovorTipovi] = await Promise.all([
        fetch(`${apiUrl}/api/igrice`, { signal }),
        fetch(`${apiUrl}/api/nivoi`, { signal }),
        fetch(`${apiUrl}/api/aktivnosti`, { signal }),
        fetch(`${apiUrl}/api/tipovi-aktivnosti`, { signal }),
      ]);
      if (![odgovorIgrice, odgovorNivoi, odgovorAktivnosti, odgovorTipovi].every((r) => r.ok)) throw new Error('Server nije vratio podatke.');
      const [podaciIgrice, podaciNivoi, podaciAktivnosti, podaciTipovi] = await Promise.all([
        odgovorIgrice.json(), odgovorNivoi.json(), odgovorAktivnosti.json(), odgovorTipovi.json(),
      ]);
      if (![podaciIgrice, podaciNivoi, podaciAktivnosti, podaciTipovi].every(Array.isArray)) throw new Error('Neispravan format podataka.');
      if (!signal?.aborted) {
        setIgrice(podaciIgrice);
        if (igricaId) {
          setOdabrana(podaciIgrice.find((igra: Igrica) => String(igra.id) === igricaId && igra.idKategorije === Number(kategorijaId) && igra.status === 'AKTIVNA') ?? null);
        }
        setNivoi(podaciNivoi);
        setAktivnosti(podaciAktivnosti);
        setTipovi(podaciTipovi);
      }
    } catch {
      if (!signal?.aborted) setGreska(apiUrl ? 'Ne možemo učitati igrice i nivoe. Provjeri vezu sa serverom.' : 'Adresa servera nije podešena.');
    } finally {
      if (!signal?.aborted) setUcitavanje(false);
    }
  }, [igricaId, kategorijaId]);

  useEffect(() => {
    const controller = new AbortController();
    void ucitaj(controller.signal);
    return () => controller.abort();
  }, [ucitaj]);

  const vidljiveIgrice = igrice.filter((igra) => igra.idKategorije === Number(kategorijaId) && igra.status === 'AKTIVNA');
  const vidljiviNivoi = nivoi.filter((nivo) => nivo.idIgrice === odabrana?.id).sort((a, b) => a.redniBroj - b.redniBroj);
  const aktivnostiNivoa = aktivnosti.filter((a) => a.idNivoa === odabraniNivo?.id).sort((a, b) => a.redniBroj - b.redniBroj);
  // Najbolji rezultat po aktivnosti računa se samo unutar odabrane igrice.
  const nivoiIgrice = new Set(nivoi.filter(n => n.idIgrice === odabrana?.id).map(n => n.id));
  const zadaciIgrice = new Set(aktivnosti.filter(a => nivoiIgrice.has(a.idNivoa)).map(a => String(a.id)));
  const ukupnoBodova = [...zadaciIgrice].reduce((zbir, id) => zbir + (bodoviPoAktivnosti[id] ?? 0), 0);

  const obrisiRezultate = async () => {
    if (!profil || !apiUrl || brisanje) return;
    setBrisanje(true);
    setPorukaBrisanja('');
    try {
      await obrisiLokalneRezultate(profil, apiUrl);
      setBodoviPoAktivnosti({});
      setPotvrdaBrisanja(false);
      setPorukaBrisanja('Probni rezultati su obrisani na ovom uređaju.');
    } catch {
      setPorukaBrisanja('Rezultati nisu obrisani. Pokušaj ponovo.');
    } finally { setBrisanje(false); }
  };

  const nazad = () => {
    if (odabraniNivo) setOdabraniNivo(null);
    else if (odabrana && igricaId && router.canGoBack()) router.back();
    else if (odabrana) setOdabrana(null);
    else if (router.canGoBack()) router.back();
    else router.replace('/categories');
  };

  return (
    <View style={styles.page}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel="Nazad" onPress={nazad} style={styles.back}>
          <Text style={styles.backText}>‹</Text>
        </Pressable>
        <Text style={styles.title}>{odabraniNivo?.naziv || odabrana?.naziv || naziv || 'Igrice'}</Text>
      </View>
      {ucitavanje ? (
        <View style={styles.center}><ActivityIndicator size="large" color="#238a7b" /><Text style={styles.message}>Učitavamo...</Text></View>
      ) : greska ? (
        <View style={styles.center}><Text style={styles.message}>{greska}</Text><Pressable accessibilityRole="button" onPress={() => void ucitaj()} style={styles.retry}><Text style={styles.name}>Pokušaj ponovo</Text></Pressable></View>
      ) : odabraniNivo ? (
        <ScrollView contentContainerStyle={styles.content}>
          <Text style={styles.subtitle}>Izaberi aktivnost!</Text>
          <View style={styles.list}>
            {aktivnostiNivoa.length === 0 ? <Text style={styles.message}>Ovaj nivo još nema aktivnosti.</Text> : aktivnostiNivoa.map((aktivnost) => {
              const oznaka = tipovi.find((tip) => tip.id === aktivnost.idTipa)?.oznaka;
              return (
                <Pressable key={aktivnost.id} accessibilityRole="button" style={styles.card}
                  onPress={() => {
                    if (oznaka === 'memorija') router.push({ pathname: './memorija', params: { id: String(aktivnost.id), uputstvo: aktivnost.uputstvo, bodovi: String(aktivnost.brojBodova) } });
                    if (oznaka === 'osmosmjerka') router.push({ pathname: './osmosmjerka', params: { id: String(aktivnost.id), uputstvo: aktivnost.uputstvo, bodovi: String(aktivnost.brojBodova) } });
                    if (oznaka === 'pitanje') router.push({ pathname: '/pitanje/[id]', params: { id: String(aktivnost.id), bodovi: String(aktivnost.brojBodova) } });
                    if (oznaka === 'spajanje') router.push({ pathname: '/spajanje/[id]', params: { id: String(aktivnost.id), bodovi: String(aktivnost.brojBodova) } });
                    if (oznaka === 'razvrstavanje') router.push({ pathname: '/razvrstavanje/[id]', params: { id: String(aktivnost.id), bodovi: String(aktivnost.brojBodova) } });
                  }}>
                  <View style={styles.circle}><Text style={styles.number}>{aktivnost.redniBroj}</Text></View>
                  <Text style={styles.name}>{oznaka === 'memorija' ? 'Memorija' : oznaka === 'osmosmjerka' ? 'Osmosmjerka' : oznaka === 'pitanje' ? 'Pitanje' : oznaka === 'spajanje' ? 'Spajanje' : oznaka === 'razvrstavanje' ? 'Razvrstavanje' : 'Aktivnost uskoro'}</Text>
                  <Text style={styles.description}>{aktivnost.uputstvo}</Text>
                </Pressable>
              );
            })}
          </View>
        </ScrollView>
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          <Text style={styles.subtitle}>{odabrana ? 'Izaberi nivo!' : 'Izaberi igricu!'}</Text>
          {odabrana ? <Text style={styles.hint}>
            {stanjeNapretka === 'ucitava' ? 'Učitavamo probne bodove...' :
              stanjeNapretka === 'greska' ? 'Ne možemo učitati bodove na ovom uređaju.' :
              profil ? `Profil ${profil.ime}: ${ukupnoBodova} bodova u ovoj igrici · probno na uređaju` :
              'Izaberi profil na početku da bi se bodovi sačuvali.'}
          </Text> : null}
          {odabrana && profil && stanjeNapretka === 'spremno' ? <View>
            {porukaBrisanja ? <Text style={styles.hint}>{porukaBrisanja}</Text> : null}
            {!potvrdaBrisanja ? <Pressable accessibilityRole="button" onPress={() => { setPorukaBrisanja(''); setPotvrdaBrisanja(true); }}>
              <Text style={styles.hint}>Obriši probne rezultate profila</Text>
            </Pressable> : <View>
              <Text style={styles.hint}>Obrisati sve probne rezultate profila {profil.ime} na ovom uređaju za ovaj server? Brišu se bodovi, pokušaji i rekordi iz svih potkategorija. Profil i avatar ostaju.</Text>
              <Pressable accessibilityRole="button" disabled={brisanje} onPress={() => void obrisiRezultate()}><Text style={styles.hint}>{brisanje ? 'Brišemo...' : 'Da, obriši rezultate'}</Text></Pressable>
              <Pressable accessibilityRole="button" disabled={brisanje} onPress={() => setPotvrdaBrisanja(false)}><Text style={styles.hint}>Odustani</Text></Pressable>
            </View>}
          </View> : null}
          <View style={styles.list}>
            {odabrana ? (
              vidljiviNivoi.length === 0 ? <Text style={styles.message}>Za ovu igricu još nema nivoa.</Text> :
              vidljiviNivoi.map((nivo) => {
                const zakljucan = nivo.bodoviZaOtkljucavanje > 0 &&
                  (stanjeNapretka !== 'spremno' || !profil || ukupnoBodova < nivo.bodoviZaOtkljucavanje);
                return <Pressable key={nivo.id} accessibilityRole="button" accessibilityState={{ disabled: zakljucan }} disabled={zakljucan} onPress={() => setOdabraniNivo(nivo)} style={[styles.card, zakljucan && styles.locked]}>
                  <View style={styles.circle}><Text style={styles.number}>{nivo.redniBroj}</Text></View>
                  <Text style={styles.name}>{nivo.naziv || `Nivo ${nivo.redniBroj}`}</Text>
                  <Text style={styles.description}>{zakljucan ? '🔒 Zaključan' : 'Otključan'}</Text>
                  {nivo.bodoviZaOtkljucavanje > 0 ? <Text style={styles.description}>Potrebno bodova: {nivo.bodoviZaOtkljucavanje}</Text> : null}
                </Pressable>;
              })
            ) : (
              vidljiveIgrice.length === 0 ? <Text style={styles.message}>U ovoj kategoriji još nema aktivnih igrica.</Text> :
              vidljiveIgrice.map((igra) => (
                <Pressable key={igra.id} accessibilityRole="button" onPress={() => setOdabrana(igra)} style={styles.card}>
                  <View style={styles.circle}><Text style={styles.number}>★</Text></View>
                  <Text style={styles.name}>{igra.naziv}</Text>
                  {igra.opis ? <Text style={styles.description}>{igra.opis}</Text> : null}
                </Pressable>
              ))
            )}
          </View>
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#B5EADF', paddingTop: 56, paddingHorizontal: 20 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  back: { width: 46, height: 46, borderRadius: 23, backgroundColor: '#FFF5B3', alignItems: 'center', justifyContent: 'center' },
  backText: { fontSize: 36, lineHeight: 40, color: '#317e72' },
  title: { flex: 1, textAlign: 'center', overflow: 'hidden', backgroundColor: '#FFDAD0', borderRadius: 24, padding: 8, fontFamily: 'Baloo2_700Bold', fontSize: 26, color: '#80575A', marginRight: 58 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20 },
  content: { paddingBottom: 48 },
  subtitle: { textAlign: 'center', marginVertical: 18, fontFamily: 'Baloo2_400Regular', fontSize: 18, color: '#285F56' },
  list: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 16 },
  card: { width: '43%', maxWidth: 200, minHeight: 150, alignItems: 'center', padding: 12, borderRadius: 24, backgroundColor: '#F5FCF7' },
  locked: { opacity: 0.55 },
  circle: { width: 80, height: 80, borderRadius: 40, backgroundColor: '#FFF3AE', alignItems: 'center', justifyContent: 'center' },
  number: { fontFamily: 'Baloo2_700Bold', fontSize: 32, color: '#D28C48' },
  name: { fontFamily: 'Baloo2_700Bold', fontSize: 18, color: '#25665B', textAlign: 'center', marginTop: 8 },
  description: { fontFamily: 'Baloo2_400Regular', fontSize: 13, color: '#476D65', textAlign: 'center' },
  message: { fontFamily: 'Baloo2_400Regular', color: '#285F56', textAlign: 'center', fontSize: 16 },
  hint: { textAlign: 'center', marginTop: 24, color: '#285F56', fontFamily: 'Baloo2_400Regular' },
  retry: { backgroundColor: '#FFF3AE', borderRadius: 20, paddingHorizontal: 20, paddingVertical: 10, marginTop: 18 },
});
