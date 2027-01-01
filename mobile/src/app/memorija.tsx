import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Easing, Image, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { dohvatiLokalniProfil, procitajMemoriju, sacuvajMemoriju, type LokalniProfil, type RezultatMemorije } from '../lib/lokalni-rezultati';
import { prikaziVrijeme, useVrijemeIgre } from '../lib/vrijeme-igre';
import { mobilniApi, provjeriOdgovor } from '../mobilni-api';
import { noviUUID } from '../api/igre-api';
import { PozadinaIgre } from '../components/pozadina-igre';
import { stilPoruke } from '../components/igre/stil-poruke';
import { Konfete } from '../components/igre/konfete';

type Kartica = { id: number; brojPara: number; idSadrzaja: number };
type Par = { brojPara: number; idSadrzaja: number; putanjaSlike: string; alternativniTekst: string | null };
type Memorija = { idAktivnosti: number; brojKolona: number; vrijemeZaRjesavanje: number | null; parovi: Par[]; kartice: Kartica[] };
type ServerskaMemorija = { memorija: Memorija; pronadjeneKartice: number[]; brojPoteza: number; osvojeniBodovi: number };
const apiUrl = process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, '');

function KarticaPrikaz({ otvorena, uparena, slika, opis, spremna, onPress, onLoad, onError, redniBroj }: {
  otvorena: boolean; uparena: boolean; slika: string; opis: string; spremna: boolean;
  onPress: () => void; onLoad: () => void; onError: () => void; redniBroj: number;
}) {
  const okret = useRef(new Animated.Value(otvorena ? 1 : 0)).current;
  const naglasak = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    const animacija = Animated.timing(okret, { toValue: otvorena ? 1 : 0, duration: 300, easing: Easing.inOut(Easing.cubic), useNativeDriver: true });
    animacija.start();
    return () => animacija.stop();
  }, [otvorena, okret]);
  useEffect(() => {
    if (uparena) Animated.sequence([
      Animated.spring(naglasak, { toValue: 1.12, useNativeDriver: true }),
      Animated.spring(naglasak, { toValue: 1, useNativeDriver: true }),
    ]).start();
  }, [uparena, naglasak]);
  const prednja = okret.interpolate({ inputRange: [0, 1], outputRange: ['180deg', '360deg'] });
  const zadnja = okret.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] });
  return <Animated.View style={{ transform: [{ scale: naglasak }] }}>
    <Pressable accessibilityRole="button" accessibilityLabel={`Kartica ${redniBroj}, ${otvorena ? 'otvorena' : 'zatvorena'}`} onPress={onPress} style={styles.cardShell}>
      <Animated.View style={[styles.card, styles.face, { transform: [{ perspective: 800 }, { rotateY: zadnja }], opacity: okret.interpolate({ inputRange: [0, 0.49, 0.5, 1], outputRange: [1, 1, 0, 0] }) }]}><Image source={require('../../assets/images/upitnik-memorija.png')} style={styles.questionImage} resizeMode="contain" accessible={false} /></Animated.View>
      <Animated.View style={[styles.card, styles.face, { transform: [{ perspective: 800 }, { rotateY: prednja }], opacity: okret.interpolate({ inputRange: [0, 0.49, 0.5, 1], outputRange: [0, 0, 1, 1] }) }]}>
        <Image source={{ uri: slika }} style={styles.image} resizeMode="contain" onLoad={onLoad} onError={onError} accessible={otvorena} accessibilityLabel={opis} />
        {!spremna && otvorena ? <ActivityIndicator color="#238a7b" /> : null}
      </Animated.View>
    </Pressable>
  </Animated.View>;
}

export default function MemorijaScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { id, uputstvo, bodovi, idPokusajaAktivnosti } = useLocalSearchParams<{ id: string; uputstvo?: string; bodovi?: string; idPokusajaAktivnosti?: string }>();
  const serverski = idPokusajaAktivnosti !== undefined;
  const ispravanPokusaj = !!idPokusajaAktivnosti && /^\d+$/.test(idPokusajaAktivnosti) && Number(idPokusajaAktivnosti) > 0;
  const maksimalniBodovi = bodovi != null && /^\d+$/.test(bodovi) ? Number(bodovi) : null;
  const [memorija, setMemorija] = useState<Memorija | null>(null);
  const [ucitavanje, setUcitavanje] = useState(true);
  const [greska, setGreska] = useState<string | null>(null);
  const [otvorene, setOtvorene] = useState<number[]>([]);
  const [pronadjeni, setPronadjeni] = useState<number[]>([]);
  const [potezi, setPotezi] = useState(0);
  const [spremneSlike, setSpremneSlike] = useState<number[]>([]);
  const [visinaSadrzaja, setVisinaSadrzaja] = useState(0);
  const [visinaUputstva, setVisinaUputstva] = useState(0);
  const [profil, setProfil] = useState<LokalniProfil | null>(null);
  const [profilUcitavanje, setProfilUcitavanje] = useState(true);
  const [rezultat, setRezultat] = useState<RezultatMemorije | null>(null);
  const [statusUpisa, setStatusUpisa] = useState('');
  const [serverskiBodovi, setServerskiBodovi] = useState(0);
  const slanjePara = useRef(false);
  const zahtjevPara = useRef<{ par: string; id: string } | null>(null);
  const montiran = useRef(true);
  const pocetakIgre = useRef<number | null>(null);
  const zavrsetakUpisan = useRef(false);
  const [slikaUspjeha, setSlikaUspjeha] = useState<string | null>(null);
  const uspjehTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const animacijaUspjeha = useRef(new Animated.Value(0)).current;
  const zavrseno = memorija !== null && memorija.kartice.length > 0 && pronadjeni.length === memorija.kartice.length;
  const vrijeme = useVrijemeIgre(zavrseno);
  useEffect(() => {
    if (!serverski || !zavrseno) return;
    const timer = setTimeout(() => { if (router.canGoBack()) router.back(); }, 2200);
    return () => clearTimeout(timer);
  }, [serverski, zavrseno, router]);
  useEffect(() => { montiran.current = true; return () => { montiran.current = false; if (uspjehTimer.current) clearTimeout(uspjehTimer.current); }; }, []);

  useEffect(() => {
    if (serverski) { setProfilUcitavanje(false); return; }
    let aktivan = true;
    dohvatiLokalniProfil().then(async p => {
      if (!aktivan) return;
      setProfil(p);
      if (p && apiUrl && id) {
        const stari = await procitajMemoriju(p, apiUrl, id);
        if (aktivan) setRezultat(stari);
      }
    }).catch(() => { if (aktivan) setStatusUpisa('Lokalni rezultat se nije mogao učitati.'); })
      .finally(() => { if (aktivan) setProfilUcitavanje(false); });
    return () => { aktivan = false; };
  }, [id, serverski]);

  const ucitaj = useCallback(async (signal?: AbortSignal) => {
    setUcitavanje(true);
    setGreska(null);
    try {
      if (!apiUrl || !/^\d+$/.test(id ?? '')) throw new Error('Nedostaje adresa ili ID aktivnosti.');
      if (serverski && !ispravanPokusaj) throw new Error('Neispravan pokušaj.');
      const odgovor = serverski
        ? await mobilniApi(`/api/pokusaji-aktivnosti/${idPokusajaAktivnosti}/memorija`, { method: 'GET', signal })
        : await mobilniApi(`/api/aktivnosti/${id}/memorija`, { signal });
      await provjeriOdgovor(odgovor, 'Memorija nije dostupna.');
      const odgovorPodaci = await odgovor.json();
      const stanje: ServerskaMemorija | null = serverski ? odgovorPodaci : null;
      const podaci: Memorija = stanje ? stanje.memorija : odgovorPodaci;
      if (!Array.isArray(podaci.kartice) || !Array.isArray(podaci.parovi) || podaci.kartice.length === 0 || podaci.brojKolona < 2 || podaci.brojKolona > 10) throw new Error('Neispravni podaci.');
      // Kartice učitavaju slike odmah pri prikazu, uključujući dok su okrenute poleđinom.
      if (!signal?.aborted) {
        setSpremneSlike([]);
        setMemorija(podaci);
        setOtvorene([]);
        setPronadjeni(stanje?.pronadjeneKartice ?? []);
        setPotezi(stanje?.brojPoteza ?? 0);
        setServerskiBodovi(stanje?.osvojeniBodovi ?? 0);
        pocetakIgre.current = null;
        zavrsetakUpisan.current = false;
        vrijeme.resetuj();
        setSlikaUspjeha(null);
        if (uspjehTimer.current) clearTimeout(uspjehTimer.current);
      }
    } catch {
      if (!signal?.aborted) setGreska('Ne možemo učitati memoriju. Provjeri vezu sa serverom.');
    } finally {
      if (!signal?.aborted) setUcitavanje(false);
    }
  }, [id, serverski, idPokusajaAktivnosti, ispravanPokusaj]);

  useEffect(() => {
    const controller = new AbortController();
    void ucitaj(controller.signal);
    return () => controller.abort();
  }, [ucitaj]);

  useEffect(() => {
    if (otvorene.length !== 2 || !memorija || !otvorene.every(idKartice => spremneSlike.includes(idKartice))) return;
    const prva = memorija.kartice.find((k) => k.id === otvorene[0]);
    const druga = memorija.kartice.find((k) => k.id === otvorene[1]);
    if (!prva || !druga) return;
    if (serverski) {
      if (!ispravanPokusaj || !idPokusajaAktivnosti || slanjePara.current) return;
      const par = [prva.id, druga.id].sort((a, b) => a - b).join(':');
      if (zahtjevPara.current?.par !== par) zahtjevPara.current = { par, id: noviUUID() };
      slanjePara.current = true;
      setStatusUpisa('Provjeravamo par...');
      void (async () => {
        try {
          const odgovor = await mobilniApi(`/api/pokusaji-aktivnosti/${idPokusajaAktivnosti}/memorija/potezi`, {
            method: 'POST', body: JSON.stringify({ idZahtjeva: zahtjevPara.current?.id, prvaKartica: prva.id, drugaKartica: druga.id }),
          });
          await provjeriOdgovor(odgovor, 'Par nije moguće provjeriti.');
          const rezultat: { tacno: boolean; osvojeniBodovi: number } = await odgovor.json();
          if (!montiran.current) return;
          setServerskiBodovi(rezultat.osvojeniBodovi);
          setPotezi(broj => broj + 1);
          setStatusUpisa(rezultat.tacno ? 'Pronađen je par!' : 'Pokušaj ponovo.');
          if (rezultat.tacno) {
            const slika = memorija.parovi.find(p => p.idSadrzaja === prva.idSadrzaja)?.putanjaSlike;
            if (slika) {
              setSlikaUspjeha(`${apiUrl}${slika}`);
              animacijaUspjeha.setValue(0);
              Animated.sequence([Animated.timing(animacijaUspjeha, { toValue: 1, duration: 400, useNativeDriver: true }),
                Animated.delay(700), Animated.timing(animacijaUspjeha, { toValue: 0, duration: 400, useNativeDriver: true })]).start();
              if (uspjehTimer.current) clearTimeout(uspjehTimer.current);
              uspjehTimer.current = setTimeout(() => setSlikaUspjeha(null), 1550);
            }
          }
          zahtjevPara.current = null;
          setTimeout(() => { if (montiran.current) { if (rezultat.tacno) setPronadjeni(prethodni => [...prethodni, prva.id, druga.id]); setOtvorene([]); slanjePara.current = false; } }, rezultat.tacno ? 450 : 800);
        } catch {
          if (montiran.current) { setStatusUpisa('Potez nije potvrđen. Provjeri vezu i pokušaj ponovo.'); setOtvorene([]); }
          slanjePara.current = false;
        }
      })();
      return;
    }
    const istiPar = prva.brojPara === druga.brojPara;
    if (istiPar) {
      const par = memorija.parovi.find(p => p.idSadrzaja === prva.idSadrzaja);
      if (par?.putanjaSlike) {
        setSlikaUspjeha(`${apiUrl}${par.putanjaSlike}`);
        animacijaUspjeha.setValue(0);
        Animated.sequence([
          Animated.timing(animacijaUspjeha, { toValue: 1, duration: 400, useNativeDriver: true }),
          Animated.delay(700),
          Animated.timing(animacijaUspjeha, { toValue: 0, duration: 400, useNativeDriver: true }),
        ]).start();
        if (uspjehTimer.current) clearTimeout(uspjehTimer.current);
        uspjehTimer.current = setTimeout(() => setSlikaUspjeha(null), 1550);
      }
    }
    const timer = setTimeout(() => {
      if (istiPar) setPronadjeni((prethodni) => [...prethodni, prva.id, druga.id]);
      setOtvorene([]);
    }, istiPar ? 450 : 1000);
    return () => clearTimeout(timer);
  }, [otvorene, memorija, spremneSlike, animacijaUspjeha, serverski, idPokusajaAktivnosti, ispravanPokusaj]);

  const otvoriKarticu = (kartica: Kartica) => {
    if (otvorene.length >= 2 || otvorene.includes(kartica.id) || pronadjeni.includes(kartica.id)) return;
    if (pocetakIgre.current === null) pocetakIgre.current = Date.now();
    vrijeme.zapocni();
    if (!serverski && otvorene.length === 1) setPotezi((broj) => broj + 1);
    setOtvorene((prethodne) => [...prethodne, kartica.id]);
  };

  useEffect(() => {
    if (serverski) return;
    if (!zavrseno || profilUcitavanje || zavrsetakUpisan.current || pocetakIgre.current === null) return;
    zavrsetakUpisan.current = true;
    const trajanje = Math.max(0, Date.now() - pocetakIgre.current);
    if (!profil || !apiUrl || !id) {
      setStatusUpisa('Izaberi profil na početku da se rezultat sačuva na ovom uređaju.');
      return;
    }
    setStatusUpisa('Čuvamo rezultat na ovom uređaju...');
    void sacuvajMemoriju(profil, apiUrl, id, trajanje, maksimalniBodovi)
      .then(r => { setRezultat(r); setStatusUpisa('Rezultat je sačuvan samo na ovom uređaju.'); })
      .catch(() => setStatusUpisa('Rezultat nije sačuvan. Provjeri prostor i postavke uređaja.'));
  }, [zavrseno, profilUcitavanje, profil, id, maksimalniBodovi, serverski]);
  // Ograničavamo broj kolona na male ekrane kako kartice ne bi bile preuske.
  const brojKolona = Math.min(memorija?.brojKolona ?? 2, Math.max(1, Math.floor((Math.min(width - 40, 440)) / 80)));
  const brojRedova = Math.ceil((memorija?.kartice.length ?? 0) / brojKolona);
  // Ostavimo prostor za naslov i poruku, pa umanjimo mrežu samo kada je potrebno.
  const prostorZaMrezu = visinaSadrzaja - visinaUputstva - 36;
  const sirinaMreze = brojRedova > 0 && prostorZaMrezu > 0
    ? Math.min(width - 40, 440, Math.max(56, Math.floor(prostorZaMrezu / brojRedova)) * brojKolona)
    : Math.min(width - 40, 440);

  return (
    <PozadinaIgre><View style={styles.page}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel="Nazad" onPress={() => router.canGoBack() ? router.back() : router.replace('/categories')} style={styles.back}><Text style={styles.backText}>‹</Text></Pressable>
        <Text style={styles.title} numberOfLines={1} adjustsFontSizeToFit>Memorija</Text>
        <View style={styles.clock} accessibilityLabel={`Vrijeme igre ${prikaziVrijeme(vrijeme.sekunde)}`}><Text style={styles.clockIcon}>⏱</Text><Text style={styles.clockText}>{prikaziVrijeme(vrijeme.sekunde)}</Text></View>
      </View>
      {ucitavanje ? <View style={styles.center}><ActivityIndicator size="large" color="#238a7b" /><Text style={styles.message}>Učitavamo kartice i slike...</Text></View> :
        greska ? <View style={styles.center}><Text style={styles.message}>{greska}</Text><Pressable accessibilityRole="button" onPress={() => void ucitaj()} style={styles.retry}><Text style={styles.message}>Pokušaj ponovo</Text></Pressable></View> :
        <ScrollView contentContainerStyle={styles.content} onLayout={(event) => setVisinaSadrzaja(event.nativeEvent.layout.height)}>
          <View style={styles.info} onLayout={(event) => setVisinaUputstva(event.nativeEvent.layout.height)}>
          <Text style={styles.message}>{uputstvo || 'Pronađi parove istih slika.'}</Text>
          <View style={styles.stats}>
            <Text style={styles.stat}>Parovi: {pronadjeni.length / 2} / {memorija?.kartice.length ? memorija.kartice.length / 2 : 0}</Text>
            <Text style={styles.stat}>Potezi: {potezi}</Text>
            {serverski ? <Text style={styles.stat}>Bodovi: {serverskiBodovi}{maksimalniBodovi != null ? ` / ${maksimalniBodovi}` : ''}</Text> : null}
          </View>
          {serverski && statusUpisa.startsWith('Potez nije potvrđen') ? <Text style={styles.note}>{statusUpisa}</Text> : null}
          {zavrseno ? <View style={styles.success}><Text style={styles.successText}>Bravo! Svi parovi su pronađeni!</Text>{!serverski && rezultat ? <Text style={styles.note}>Najkraće vrijeme: {(rezultat.najboljiMs / 1000).toFixed(1)} s</Text> : null}{!serverski && maksimalniBodovi != null ? <Text style={styles.note}>Bodovi: {maksimalniBodovi} / {maksimalniBodovi}</Text> : null}{!serverski && statusUpisa ? <Text style={styles.note}>{statusUpisa}</Text> : null}{!serverski ? <Pressable accessibilityRole="button" disabled={statusUpisa.startsWith('Čuvamo')} onPress={() => void ucitaj()} style={styles.retry}><Text style={styles.message}>Igraj ponovo</Text></Pressable> : null}</View> : null}
          </View>
          <View style={[styles.grid, { width: sirinaMreze }]}>
            {memorija?.kartice.map((kartica, index) => (
              <View key={kartica.id} style={[styles.cardSpace, { width: `${100 / brojKolona}%` }]}>
                <KarticaPrikaz redniBroj={index + 1} otvorena={otvorene.includes(kartica.id) || pronadjeni.includes(kartica.id)} uparena={pronadjeni.includes(kartica.id)} spremna={spremneSlike.includes(kartica.id)}
                  slika={`${apiUrl}${memorija.parovi.find(par => par.idSadrzaja === kartica.idSadrzaja)?.putanjaSlike ?? ''}`}
                  opis={memorija.parovi.find(par => par.idSadrzaja === kartica.idSadrzaja)?.alternativniTekst || 'Slika na kartici'}
                  onPress={() => otvoriKarticu(kartica)}
                  onLoad={() => setSpremneSlike(prethodne => prethodne.includes(kartica.id) ? prethodne : [...prethodne, kartica.id])}
                  onError={() => setGreska('Ne možemo učitati slike. Provjeri vezu sa serverom.')} />
              </View>
            ))}
          </View>
        </ScrollView>}
      {slikaUspjeha ? <View pointerEvents="none" style={styles.celebrationOverlay}>
        <Konfete key={slikaUspjeha} />
        <Animated.View style={[stilPoruke.kartica, { opacity: animacijaUspjeha }]}><Text style={stilPoruke.tekst}>Pronađen je par!</Text></Animated.View>
        <View style={styles.celebrationPair}>{[-1, 1].map(smjer => <Animated.View key={smjer} style={[styles.celebrationCard, { opacity: animacijaUspjeha, transform: [
          { translateX: animacijaUspjeha.interpolate({ inputRange: [0, 1], outputRange: [smjer * 100, 0] }) },
          { translateY: animacijaUspjeha.interpolate({ inputRange: [0, 1], outputRange: [80, 0] }) },
          { scale: animacijaUspjeha.interpolate({ inputRange: [0, 1], outputRange: [0.65, 1] }) },
        ] }]}><Image source={{ uri: slikaUspjeha }} style={styles.celebrationImage} resizeMode="contain" /></Animated.View>)}</View>
      </View> : null}
    </View></PozadinaIgre>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, paddingTop: 56, paddingHorizontal: 20 },
  header: { position: 'relative', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 58 },
  back: { width: 46, height: 46, borderRadius: 23, backgroundColor: '#FFF5B3', alignItems: 'center', justifyContent: 'center' },
  backText: { fontSize: 36, lineHeight: 40, color: '#317e72' },
  title: { position: 'absolute', left: 64, right: 64, textAlign: 'center', overflow: 'hidden', backgroundColor: '#F2F58C', borderWidth: 2, borderColor: '#EBAE75', borderRadius: 32, padding: 8, fontFamily: 'Baloo2_700Bold', fontSize: 26, color: '#285F56' },
  clock: { width: 56, minHeight: 48, paddingHorizontal: 2, paddingVertical: 3, borderRadius: 17, backgroundColor: '#F2F58C', alignItems: 'center', justifyContent: 'center', zIndex: 2 },
  clockIcon: { fontSize: 16, lineHeight: 18, color: '#80575A' },
  clockText: { marginTop: 2, fontFamily: 'Baloo2_700Bold', fontSize: 14, lineHeight: 16, color: '#80575A' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
  content: { alignItems: 'center', paddingTop: 16, paddingBottom: 28 },
  info: { alignItems: 'center', width: '100%', marginBottom: 10 },
  message: { fontFamily: 'Baloo2_400Regular', fontSize: 18, textAlign: 'center', color: '#285F56' },
  stats: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginTop: 10 },
  stat: { overflow: 'hidden', fontFamily: 'Baloo2_700Bold', fontSize: 14, textAlign: 'center', color: '#285F56', backgroundColor: '#E5F5E7', borderColor: '#8FCB9D', borderWidth: 1, borderRadius: 18, paddingHorizontal: 10, paddingVertical: 4 },
  note: { fontFamily: 'Baloo2_400Regular', fontSize: 14, textAlign: 'center', color: '#476D65', marginVertical: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', width: '100%', maxWidth: 440, justifyContent: 'center' },
  cardSpace: { padding: 6 },
  cardShell: { aspectRatio: 1 },
  card: { borderRadius: 22, backgroundColor: '#F2F58C', borderWidth: 3, borderColor: '#F7C7B8' },
  questionImage: { width: '72%', height: '72%' },
  face: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', backfaceVisibility: 'hidden' },
  image: { width: '82%', height: '82%' },
  celebrationOverlay: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, zIndex: 30, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  celebrationPair: { flexDirection: 'row', gap: 12, marginTop: 10 },
  celebrationCard: { width: 108, height: 108, borderRadius: 24, borderWidth: 2, borderColor: '#EBAE75', backgroundColor: '#F9FFF6', alignItems: 'center', justifyContent: 'center', elevation: 8 },
  celebrationImage: { width: 80, height: 80 },
  success: { alignItems: 'center', marginTop: 8 },
  successText: { fontFamily: 'Baloo2_700Bold', fontSize: 18, textAlign: 'center', color: '#285F56' },
  retry: { marginTop: 18, paddingHorizontal: 20, paddingVertical: 10, borderRadius: 20, backgroundColor: '#FFF3AE' },
});
