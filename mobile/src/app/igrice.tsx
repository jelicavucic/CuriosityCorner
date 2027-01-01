import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { dohvatiLokalniProfil, type LokalniProfil } from '../lib/lokalni-rezultati';
import { pokusajiApi } from '../api/pokusaji';
import { PozadinaIgre } from '../components/pozadina-igre';
import { nazivBodova } from '../lib/bodovi-tekst';
import { mobilniApi } from '../mobilni-api';

type Igrica = { id: number; idKategorije: number; naziv: string; opis: string | null; status: string; minimalniUzrast: number; maksimalniUzrast: number };
type Nivo = { id: number; idIgrice: number; redniBroj: number; naziv: string; bodoviZaOtkljucavanje: number };
type Aktivnost = { id: number; idNivoa: number; idTipa: number; redniBroj: number; uputstvo: string; brojBodova: number };
type TipAktivnosti = { id: number; oznaka: string };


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
  const [napredak, setNapredak] = useState<Record<string, number> | null>(null);
  const [stanjeNapretka, setStanjeNapretka] = useState<'ucitava' | 'spremno' | 'greska'>('ucitava');
  const [pokreceNivo, setPokreceNivo] = useState(false);
  const [porukaNivoa, setPorukaNivoa] = useState('');
  const pokretanjeNivoa = useRef(false);

  // Ponovno čitamo nakon povratka iz igre jer se rezultat mogao promijeniti.
  useFocusEffect(useCallback(() => {
    let aktivan = true;
    setStanjeNapretka('ucitava');
    setNapredak(null);
    dohvatiLokalniProfil().then(async odabrani => {
      if (!aktivan) return;
      setProfil(odabrani);
      const id = odabrani && /^igrac:(\d+)$/.exec(odabrani.id)?.[1];
      const bodovi = id ? await pokusajiApi.bodoviIgrica(Number(id)) : null;
      if (aktivan) {
        setNapredak(bodovi);
        setStanjeNapretka('spremno');
      }
    }).catch(() => { if (aktivan) setStanjeNapretka('greska'); });
    return () => { aktivan = false; };
  }, []));

  const ucitaj = useCallback(async (signal?: AbortSignal) => {
    setUcitavanje(true);
    setGreska(null);
    try {
      const lokalniProfil = await dohvatiLokalniProfil();
      const idIgraca = lokalniProfil && /^igrac:(\d+)$/.exec(lokalniProfil.id)?.[1];
      if (!idIgraca) throw new Error('Izaberi dječiji profil prije pregleda igrica.');
      const [odgovorIgrice, odgovorNivoi, odgovorAktivnosti, odgovorTipovi] = await Promise.all([
        mobilniApi(`/api/igraci/${idIgraca}/igrice`, { signal }),
        mobilniApi('/api/nivoi', { signal }),
        mobilniApi('/api/aktivnosti', { signal }),
        mobilniApi('/api/tipovi-aktivnosti', { signal }),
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
      if (!signal?.aborted) setGreska('Ne možemo učitati igrice i nivoe. Provjeri vezu sa serverom.');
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
  const podrzanNivo = aktivnostiNivoa.length > 0 && aktivnostiNivoa.every(a =>
    ['memorija', 'osmosmjerka', 'pitanje', 'spajanje', 'razvrstavanje'].includes(tipovi.find(t => t.id === a.idTipa)?.oznaka.toLowerCase() ?? ''));
  const ukupnoBodova = odabrana ? (napredak?.[odabrana.id] ?? 0) : 0;

  const nazad = () => {
    if (odabraniNivo) setOdabraniNivo(null);
    else if (odabrana && igricaId && router.canGoBack()) router.back();
    else if (odabrana) setOdabrana(null);
    else if (router.canGoBack()) router.back();
    else router.replace('/categories');
  };

  const zapocniNivo = async (nivo: Nivo) => {
    if (pokretanjeNivoa.current || !odabrana) return;
    if (!profil) { setPorukaNivoa('Izaberi profil povezan s nalogom.'); return; }
    const idIgraca = /^igrac:(\d+)$/.exec(profil.id)?.[1];
    if (!idIgraca || !Number.isSafeInteger(Number(idIgraca))) { setPorukaNivoa('Izaberi profil povezan s nalogom.'); return; }
    pokretanjeNivoa.current = true; setPokreceNivo(true); setPorukaNivoa('');
    try {
      const novi = await pokusajiApi.zapocni(Number(idIgraca), odabrana.id, nivo.id);
      router.push({ pathname: '/tok-nivoa' as never, params: { idPokusaja: String(novi.id), naziv: nivo.naziv } } as never);
    } catch (e) { setPorukaNivoa(e instanceof Error ? e.message : 'Nivo nije moguće pokrenuti.'); }
    finally { pokretanjeNivoa.current = false; setPokreceNivo(false); }
  };

  return (
    <PozadinaIgre><View style={styles.page}>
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
          {podrzanNivo ? <View>
            <Pressable accessibilityRole="button" disabled={pokreceNivo} onPress={() => void zapocniNivo(odabraniNivo)} style={styles.retry}>
              <Text style={styles.name}>{pokreceNivo ? 'Pokrećemo...' : 'Započni nivo'}</Text>
            </Pressable>
            {porukaNivoa ? <Text style={styles.hint}>{porukaNivoa}</Text> : null}
          </View> : null}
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
          {porukaNivoa ? <Text style={styles.hint}>{porukaNivoa}</Text> : null}
          {odabrana ? <Text style={styles.hint}>
            {stanjeNapretka === 'ucitava' ? 'Učitavamo bodove...' :
              stanjeNapretka === 'greska' ? 'Ne možemo učitati bodove. Provjeri prijavu i vezu sa serverom.' :
              profil && napredak ? `Profil ${profil.ime}: ${ukupnoBodova} ${nazivBodova(ukupnoBodova)} u ovoj igrici` :
              'Izaberi profil na početku da bi se bodovi sačuvali.'}
          </Text> : null}
          <View style={styles.list}>
            {odabrana ? (
              vidljiviNivoi.length === 0 ? <Text style={styles.message}>Za ovu igricu još nema nivoa.</Text> :
              vidljiviNivoi.map((nivo) => {
                const zakljucan = nivo.bodoviZaOtkljucavanje > 0 &&
                  (stanjeNapretka !== 'spremno' || !profil || !napredak || ukupnoBodova < nivo.bodoviZaOtkljucavanje);
                return <Pressable key={nivo.id} accessibilityRole="button" accessibilityState={{ disabled: zakljucan || pokreceNivo }} disabled={zakljucan || pokreceNivo} onPress={() => {
                  const zadaci = aktivnosti.filter(a => a.idNivoa === nivo.id);
                  const povezani = zadaci.length > 0 && zadaci.every(a => ['memorija', 'osmosmjerka', 'pitanje', 'spajanje', 'razvrstavanje'].includes(tipovi.find(t => t.id === a.idTipa)?.oznaka.toLowerCase() ?? ''));
                  setPorukaNivoa('');
                  if (povezani) void zapocniNivo(nivo);
                  else setOdabraniNivo(nivo);
                }} style={[styles.card, zakljucan && styles.locked]}>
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
    </View></PozadinaIgre>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, paddingTop: 56, paddingHorizontal: 20 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  back: { width: 46, height: 46, borderRadius: 23, backgroundColor: '#FFF5B3', alignItems: 'center', justifyContent: 'center' },
  backText: { fontSize: 36, lineHeight: 40, color: '#317e72' },
  title: { flex: 1, textAlign: 'center', overflow: 'hidden', backgroundColor: '#F2F58C', borderColor: '#EBAE75', borderWidth: 2, borderRadius: 32, padding: 8, fontFamily: 'Baloo2_700Bold', fontSize: 26, color: '#285F56', marginRight: 58, textShadowColor: 'rgba(128,87,90,0.28)', textShadowOffset: { width: 1, height: 1 }, textShadowRadius: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20 },
  content: { paddingBottom: 48 },
  subtitle: { textAlign: 'center', marginVertical: 18, fontFamily: 'Baloo2_700Bold', fontSize: 19, color: '#285F56' },
  list: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 16 },
  card: { width: '43%', maxWidth: 200, minHeight: 150, alignItems: 'center', padding: 12, borderRadius: 28, borderWidth: 2, borderColor: '#F7C7B8', backgroundColor: '#F9FFF6' },
  locked: { opacity: 0.55 },
  circle: { width: 80, height: 80, borderRadius: 40, backgroundColor: '#F2F58C', borderWidth: 2, borderColor: '#EBAE75', alignItems: 'center', justifyContent: 'center' },
  number: { fontFamily: 'Baloo2_700Bold', fontSize: 32, color: '#472C50' },
  name: { fontFamily: 'Baloo2_700Bold', fontSize: 18, color: '#25665B', textAlign: 'center', marginTop: 8 },
  description: { fontFamily: 'Baloo2_400Regular', fontSize: 13, color: '#476D65', textAlign: 'center' },
  message: { fontFamily: 'Baloo2_400Regular', color: '#285F56', textAlign: 'center', fontSize: 16 },
  hint: { textAlign: 'center', marginTop: 24, color: '#285F56', fontFamily: 'Baloo2_400Regular' },
  retry: { backgroundColor: '#FFF3AE', borderRadius: 20, paddingHorizontal: 20, paddingVertical: 10, marginTop: 18 },
});
