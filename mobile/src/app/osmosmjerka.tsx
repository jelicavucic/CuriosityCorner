import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, Animated, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { dohvatiLokalniProfil, procitajOsmosmjerku, sacuvajOsmosmjerku, type LokalniProfil, type PokusajOsmosmjerke } from '../lib/lokalni-rezultati';
import { napraviProbnuMrezu } from '../lib/probna-mreza';
import { prikaziVrijeme, useVrijemeIgre } from '../lib/vrijeme-igre';
import { mobilniApi, provjeriOdgovor } from '../mobilni-api';
import { noviUUID } from '../api/igre-api';
import { PozadinaIgre } from '../components/pozadina-igre';
import { stilPoruke } from '../components/igre/stil-poruke';
import { Konfete } from '../components/igre/konfete';

type PodaciOsmosmjerke = { idAktivnosti: number; mreza: string[][]; rijeci: string[] };
type Polje = { red: number; kolona: number };
type PronadjenaRijec = { id: number; rijec: string; polja: Polje[] };
type ServerskaMreza = { mreza: string[][]; rijeci: { id: number; tekst: string }[]; pronadjeneId: number[]; osvojeniBodovi: number };
const apiUrl = process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, '');
// U browseru pokret koji počne na mreži služi igri, a ne pomjeranju stranice.
const dodirMreze = Platform.OS === 'web' ? ({ touchAction: 'none' } as unknown as ViewStyle) : undefined;
const noviPokusajId = () => `${Date.now()}-${Math.random().toString(36).slice(2)}`;

export default function OsmosmjerkaScreen() {
  const router = useRouter();
  const { height, width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const sirinaMreze = Math.min(width - 40, 440, Math.max(180, Math.floor((height - insets.top - insets.bottom) * 0.44)));
  const { id, uputstvo, bodovi, idPokusajaAktivnosti } = useLocalSearchParams<{ id: string; uputstvo?: string; bodovi?: string; idPokusajaAktivnosti?: string }>();
  const serverski = idPokusajaAktivnosti !== undefined;
  const ispravanPokusaj = !!idPokusajaAktivnosti && /^\d+$/.test(idPokusajaAktivnosti) && Number(idPokusajaAktivnosti) > 0;
  const maksimalniBodovi = bodovi != null && /^\d+$/.test(bodovi) ? Number(bodovi) : null;
  const [podaci, setPodaci] = useState<PodaciOsmosmjerke | null>(null);
  const [ucitavanje, setUcitavanje] = useState(true);
  const [greska, setGreska] = useState<string | null>(null);
  const [pocetak, setPocetak] = useState<Polje | null>(null);
  const [kraj, setKraj] = useState<Polje | null>(null);
  const [pronadjene, setPronadjene] = useState<PronadjenaRijec[]>([]);
  const [poruka, setPoruka] = useState('');
  const [provjerava, setProvjerava] = useState(false);
  const [profil, setProfil] = useState<LokalniProfil | null>(null);
  const [profilUcitavanje, setProfilUcitavanje] = useState(true);
  const [prethodni, setPrethodni] = useState<PokusajOsmosmjerke[]>([]);
  const [prikaziPrethodne, setPrikaziPrethodne] = useState(false);
  const [idPokusaja, setIdPokusaja] = useState(noviPokusajId);
  const [statusUpisa, setStatusUpisa] = useState('');
  const [serverskiBodovi, setServerskiBodovi] = useState(0);
  const [potvrdaZavrsetka, setPotvrdaZavrsetka] = useState(false);
  const idZavrsetka = useRef(noviUUID());
  const zahtjevRef = useRef<{ putanja: string; id: string } | null>(null);
  const [uspjeh, setUspjeh] = useState('');
  const animacijaUspjeha = useRef(new Animated.Value(0)).current;
  const uspjehTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const zavrseno = !!podaci && podaci.rijeci.length > 0 && pronadjene.length === podaci.rijeci.length;
  const vrijeme = useVrijemeIgre(zavrseno);
  useEffect(() => {
    if (!serverski || !zavrseno) return;
    const timer = setTimeout(() => { if (router.canGoBack()) router.back(); }, 2200);
    return () => clearTimeout(timer);
  }, [serverski, zavrseno, router]);
  useEffect(() => () => { if (uspjehTimer.current) clearTimeout(uspjehTimer.current); }, []);
  const provjeravaRef = useRef(false);
  const pocetakRef = useRef<Polje | null>(null);
  const krajRef = useRef<Polje | null>(null);
  const mrezaRef = useRef<ComponentRef<typeof View>>(null);
  const okvir = useRef({ x: 0, y: 0, sirina: 0 });

  const zavrsiSPostojecimBodovima = async () => {
    if (!ispravanPokusaj || !idPokusajaAktivnosti || provjeravaRef.current || zavrseno) return;
    provjeravaRef.current = true;
    setProvjerava(true);
    setPoruka('');
    try {
      const odgovor = await mobilniApi(`/api/pokusaji-aktivnosti/${idPokusajaAktivnosti}/osmosmjerka/zavrsetak`, {
        method: 'POST', body: JSON.stringify({ idZahtjeva: idZavrsetka.current }),
      });
      await provjeriOdgovor(odgovor, 'Nije moguće završiti osmosmjerku.');
      if (router.canGoBack()) router.back();
    } catch (e) {
      setPoruka(e instanceof Error ? e.message : 'Nije moguće završiti osmosmjerku.');
    } finally {
      provjeravaRef.current = false;
      setProvjerava(false);
    }
  };

  useEffect(() => {
    if (serverski) { setProfilUcitavanje(false); return; }
    let aktivan = true;
    setProfilUcitavanje(true);
    dohvatiLokalniProfil().then(async p => {
      if (!aktivan) return;
      setProfil(p);
      if (p && apiUrl && id) {
        const historija = await procitajOsmosmjerku(p, apiUrl, id);
        // Stare verzije su bilježile prazno otvaranje kao 0/ukupno.
        // Prikaži stvarno odigrane pokušaje bez brisanja sačuvanih podataka.
        if (aktivan) setPrethodni(historija.filter(pokusaj => pokusaj.brojRijeci > 0).slice(-5).reverse());
      }
    }).catch(() => { if (aktivan) setStatusUpisa('Lokalni rezultat se nije mogao učitati.'); })
      .finally(() => { if (aktivan) setProfilUcitavanje(false); });
    return () => { aktivan = false; };
  }, [id, serverski]);

  const napraviRezultat = useCallback((): PokusajOsmosmjerke | null => {
    if (!podaci || podaci.rijeci.length === 0) return null;
    return {
      id: idPokusaja,
      brojRijeci: pronadjene.length,
      ukupnoRijeci: podaci.rijeci.length,
      bodovi: maksimalniBodovi == null ? null : Math.floor(maksimalniBodovi * pronadjene.length / podaci.rijeci.length),
      zavrsen: pronadjene.length === podaci.rijeci.length,
    };
  }, [idPokusaja, podaci, pronadjene.length, maksimalniBodovi]);

  useEffect(() => {
    if (serverski) return;
    if (profilUcitavanje) return;
    const rezultat = napraviRezultat();
    if (!rezultat) return;
    if (!profil || !apiUrl || !id) {
      setStatusUpisa('Izaberi profil na početku da se rezultat sačuva na ovom uređaju.');
      return;
    }
    if (rezultat.brojRijeci === 0) {
      setStatusUpisa('Rezultat će se sačuvati kada pronađeš riječ.');
      return;
    }
    let aktivan = true;
    setStatusUpisa('Čuvamo rezultat na ovom uređaju...');
    void sacuvajOsmosmjerku(profil, apiUrl, id, rezultat)
      .then(() => { if (aktivan) setStatusUpisa('Rezultat je sačuvan samo na ovom uređaju.'); })
      .catch(() => { if (aktivan) setStatusUpisa('Rezultat nije sačuvan. Provjeri prostor i postavke uređaja.'); });
    return () => { aktivan = false; };
  }, [napraviRezultat, profilUcitavanje, profil, id, serverski]);

  const kreniIspocetka = async () => {
    const rezultat = napraviRezultat();
    if (!rezultat || !profil || !apiUrl || !id || provjeravaRef.current) return;
    setStatusUpisa('Čuvamo rezultat na ovom uređaju...');
    try {
      if (rezultat.brojRijeci > 0) {
        await sacuvajOsmosmjerku(profil, apiUrl, id, rezultat);
        setPrethodni(stari => [rezultat, ...stari.filter(pokusaj => pokusaj.id !== rezultat.id)].slice(0, 5));
      }
      setPocetak(null);
      setKraj(null);
      setPronadjene([]);
      setPoruka('');
      setIdPokusaja(noviPokusajId());
      vrijeme.resetuj();
      setUspjeh('');
      if (uspjehTimer.current) clearTimeout(uspjehTimer.current);
      const nova = podaci && napraviProbnuMrezu(podaci.mreza.length, podaci.mreza[0].length, podaci.rijeci);
      if (nova) setPodaci(staro => staro ? { ...staro, mreza: nova } : staro);
      else setPoruka('Nije uspjelo pravljenje nove mreže. Pokušaj ponovo.');
    } catch {
      setStatusUpisa('Rezultat nije sačuvan. Provjeri prostor i postavke uređaja.');
    }
  };

  const izmjeriMrezu = () => {
    mrezaRef.current?.measureInWindow((x, y, sirina) => {
      okvir.current = { x, y, sirina };
    });
  };

  const poljeNaPoziciji = (x: number, y: number): Polje | null => {
    if (!podaci || !okvir.current.sirina) return null;
    const brojKolona = podaci.mreza[0].length;
    const velicina = (okvir.current.sirina - 12) / brojKolona;
    const kolona = Math.floor((x - okvir.current.x - 6) / velicina);
    const red = Math.floor((y - okvir.current.y - 6) / velicina);
    if (red < 0 || red >= podaci.mreza.length || kolona < 0 || kolona >= brojKolona) return null;
    return { red, kolona };
  };

  const odabranaPolja = (p: Polje | null, k: Polje | null): Polje[] => {
    if (!p || !k) return [];
    const dr = k.red - p.red;
    const dk = k.kolona - p.kolona;
    if (dr !== 0 && dk !== 0 && Math.abs(dr) !== Math.abs(dk)) return [p];
    const duzina = Math.max(Math.abs(dr), Math.abs(dk));
    return Array.from({ length: duzina + 1 }, (_, i) => ({
      red: p.red + Math.sign(dr) * i,
      kolona: p.kolona + Math.sign(dk) * i,
    }));
  };

  const oznacena = odabranaPolja(pocetak, kraj);

  const provjeriOdabir = async () => {
    const p = pocetakRef.current;
    const k = krajRef.current;
    if (!p || !k || !podaci || provjeravaRef.current) return;
    const putanja = odabranaPolja(p, k);
    if (putanja.length === 1 && (p.red !== k.red || p.kolona !== k.kolona)) {
      setPoruka('Odaberi ravnu putanju: vodoravno, uspravno ili dijagonalno.');
      setPocetak(null);
      setKraj(null);
      return;
    }
    if (serverski) {
      if (!ispravanPokusaj || !idPokusajaAktivnosti || zavrseno) return;
      const kljuc = `${p.red}:${p.kolona}:${k.red}:${k.kolona}`;
      if (zahtjevRef.current?.putanja !== kljuc) zahtjevRef.current = { putanja: kljuc, id: noviUUID() };
      provjeravaRef.current = true;
      setProvjerava(true);
      try {
        const odgovor = await mobilniApi(`/api/pokusaji-aktivnosti/${idPokusajaAktivnosti}/osmosmjerka/potezi`, {
          method: 'POST', body: JSON.stringify({ idZahtjeva: zahtjevRef.current.id,
            pocetniRed: p.red, pocetnaKolona: p.kolona, krajnjiRed: k.red, krajnjaKolona: k.kolona }),
        });
        await provjeriOdgovor(odgovor, 'Potez nije moguće provjeriti.');
        const rezultat: { tacno: boolean; dodijeljeniBodovi: number; osvojeniBodovi: number } = await odgovor.json();
        const stanje = await mobilniApi(`/api/pokusaji-aktivnosti/${idPokusajaAktivnosti}/osmosmjerka`, { method: 'GET' });
        await provjeriOdgovor(stanje, 'Rezultat nije moguće učitati.');
        const mreza: ServerskaMreza = await stanje.json();
        const noveRijeci = mreza.rijeci.filter(r => mreza.pronadjeneId.includes(r.id) && !pronadjene.some(s => s.id === r.id));
        setServerskiBodovi(mreza.osvojeniBodovi);
        setPronadjene(stare => mreza.rijeci.filter(r => mreza.pronadjeneId.includes(r.id)).map(r => ({
          id: r.id, rijec: r.tekst, polja: stare.find(s => s.id === r.id)?.polja ?? (noveRijeci.length === 1 && noveRijeci[0].id === r.id ? putanja : []),
        })));
        setPoruka(rezultat.tacno ? (noveRijeci.length > 0 ? 'Bravo! Riječ je pronađena.' : 'Ta riječ je već pronađena.') : 'To nije tražena riječ. Pokušaj ponovo.');
        if (noveRijeci.length === 1) {
          setUspjeh(noveRijeci[0].tekst);
          animacijaUspjeha.setValue(0);
          Animated.spring(animacijaUspjeha, { toValue: 1, useNativeDriver: true }).start();
          if (uspjehTimer.current) clearTimeout(uspjehTimer.current);
          uspjehTimer.current = setTimeout(() => setUspjeh(''), 1500);
        }
        zahtjevRef.current = null;
      } catch {
        setPoruka('Potez nije potvrđen. Provjeri vezu i pokušaj ponovo.');
      } finally {
        provjeravaRef.current = false; setProvjerava(false);
        setPocetak(null); setKraj(null); pocetakRef.current = null; krajRef.current = null;
      }
      return;
    }
    const normalizuj = (s: string) => s.toLocaleUpperCase().normalize('NFC');
    const slova = putanja.map(polje => podaci.mreza[polje.red][polje.kolona]);
    const naprijed = normalizuj(slova.join(''));
    const nazad = normalizuj([...slova].reverse().join(''));
    const odgovarajuce = podaci.rijeci.map((rijec, index) => ({ rijec, index })).filter(r => [naprijed, nazad].includes(normalizuj(r.rijec)));
    const nova = odgovarajuce.find(r => !pronadjene.some(postoji => postoji.id === r.index));
    if (nova) {
      setPronadjene(prethodne => [...prethodne, { id: nova.index, rijec: nova.rijec, polja: putanja }]);
      setPoruka('Bravo! Riječ je pronađena.');
      setUspjeh(nova.rijec);
      animacijaUspjeha.setValue(0);
      Animated.spring(animacijaUspjeha, { toValue: 1, useNativeDriver: true }).start();
      if (uspjehTimer.current) clearTimeout(uspjehTimer.current);
      uspjehTimer.current = setTimeout(() => setUspjeh(''), 1500);
    } else setPoruka(odgovarajuce.length ? 'Ta riječ je već pronađena.' : 'To nije tražena riječ. Pokušaj ponovo.');
    setPocetak(null);
    setKraj(null);
    pocetakRef.current = null;
    krajRef.current = null;
  };

  const ucitaj = useCallback(async (signal?: AbortSignal) => {
    setUcitavanje(true);
    setGreska(null);
    try {
      if (serverski) {
        if (!ispravanPokusaj || !idPokusajaAktivnosti) throw new Error('Neispravan pokušaj.');
        const odgovor = await mobilniApi(`/api/pokusaji-aktivnosti/${idPokusajaAktivnosti}/osmosmjerka`, { method: 'GET', signal });
        await provjeriOdgovor(odgovor, 'Mreža pokušaja nije dostupna.');
        const stanje: ServerskaMreza = await odgovor.json();
        if (!signal?.aborted) {
          setPodaci({ idAktivnosti: Number(id), mreza: stanje.mreza, rijeci: stanje.rijeci.map(r => r.tekst) });
          setPronadjene(stanje.rijeci.filter(r => stanje.pronadjeneId.includes(r.id)).map(r => ({ id: r.id, rijec: r.tekst, polja: [] })));
          setServerskiBodovi(stanje.osvojeniBodovi);
        }
        return;
      }
      if (!apiUrl || !/^\d+$/.test(id ?? '')) throw new Error('Nedostaje adresa ili ID aktivnosti.');
      const odgovor = await mobilniApi(`/api/aktivnosti/${id}/osmosmjerka`, { signal });
      if (!odgovor.ok) throw new Error('Osmosmjerka nije dostupna.');
      const rezultat: PodaciOsmosmjerke = await odgovor.json();
      if (!Array.isArray(rezultat.mreza) || rezultat.mreza.length === 0 ||
          !rezultat.mreza.every((red) => Array.isArray(red) && red.length === rezultat.mreza[0].length) ||
          rezultat.mreza[0].length === 0 || !Array.isArray(rezultat.rijeci)) throw new Error('Neispravni podaci.');
      const novaMreza = napraviProbnuMrezu(rezultat.mreza.length, rezultat.mreza[0].length, rezultat.rijeci);
      if (!signal?.aborted) {
        setPodaci({ ...rezultat, mreza: novaMreza ?? rezultat.mreza });
        if (!novaMreza) setPoruka('Nova mreža se nije mogla napraviti, pa je prikazana postojeća.');
      }
    } catch {
      if (!signal?.aborted) setGreska('Ne možemo učitati osmosmjerku. Provjeri vezu i da li je igrica aktivna.');
    } finally {
      if (!signal?.aborted) setUcitavanje(false);
    }
  }, [id, serverski, idPokusajaAktivnosti, ispravanPokusaj]);

  useEffect(() => {
    const controller = new AbortController();
    void ucitaj(controller.signal);
    return () => controller.abort();
  }, [ucitaj]);

  return (
    <PozadinaIgre><View style={styles.page}>
      <Stack.Screen options={{ gestureEnabled: false }} />
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel="Nazad" onPress={() => router.canGoBack() ? router.back() : router.replace('/categories')} style={styles.back}><Text style={styles.backText}>‹</Text></Pressable>
        <Text style={styles.title} numberOfLines={1} adjustsFontSizeToFit>Osmosmjerka</Text>
        <View style={styles.clock} accessibilityLabel={`Vrijeme igre ${prikaziVrijeme(vrijeme.sekunde)}`}><Text style={styles.clockIcon}>⏱</Text><Text style={styles.clockText}>{prikaziVrijeme(vrijeme.sekunde)}</Text></View>
      </View>
      {!ucitavanje && !greska && podaci ? <View style={styles.stats}>
        <Text style={styles.points}>Riječi: {pronadjene.length} / {podaci.rijeci.length}</Text>
        {serverski ? <Text style={styles.points}>Bodovi: {serverskiBodovi}{maksimalniBodovi != null ? ` / ${maksimalniBodovi}` : ''}</Text> : podaci.rijeci.length > 0 && maksimalniBodovi != null ? (
          <Text style={styles.points}>Probni bodovi: {Math.floor(maksimalniBodovi * pronadjene.length / podaci.rijeci.length)} / {maksimalniBodovi}</Text>
        ) : null}
      </View> : null}
      {ucitavanje ? <View style={styles.center}><ActivityIndicator size="large" color="#238a7b" /><Text style={styles.message}>Učitavamo mrežu...</Text></View> :
        greska ? <View style={styles.center}><Text style={styles.message}>{greska}</Text><Pressable accessibilityRole="button" onPress={() => void ucitaj()} style={styles.retry}><Text style={styles.message}>Pokušaj ponovo</Text></Pressable></View> :
        <ScrollView contentContainerStyle={styles.content} onScroll={izmjeriMrezu} scrollEventThrottle={16} scrollEnabled={!pocetak}>
          <Text style={styles.message}>{uputstvo || 'Pronađi skrivene riječi u mreži slova.'}</Text>
          {profil ? <Text style={styles.note}>Profil: {profil.ime} · probno na uređaju</Text> : null}
          {prethodni.length > 0 ? <View>
            <Pressable accessibilityRole="button" accessibilityState={{ expanded: prikaziPrethodne }} onPress={() => setPrikaziPrethodne(prikaz => !prikaz)}>
              <Text style={styles.note}>{prikaziPrethodne ? 'Sakrij prethodne pokušaje' : 'Prikaži prethodne pokušaje'}</Text>
            </Pressable>
            {prikaziPrethodne ? prethodni.map((pokusaj, index) => (
              <Text key={pokusaj.id} style={styles.note}>{index + 1}. {pokusaj.brojRijeci} / {pokusaj.ukupnoRijeci} riječi ({Math.floor(100 * pokusaj.brojRijeci / pokusaj.ukupnoRijeci)}%)</Text>
            )) : null}
          </View> : null}
          <Text style={styles.instruction}>Prevuci preko slova da odabereš riječ.</Text>
          <View
            ref={mrezaRef}
            onLayout={izmjeriMrezu}
            onStartShouldSetResponder={() => !provjerava}
            onMoveShouldSetResponder={() => !provjerava}
            onStartShouldSetResponderCapture={() => !provjerava}
            onMoveShouldSetResponderCapture={() => !provjerava}
            onResponderTerminationRequest={() => false}
            onResponderGrant={(event) => {
              izmjeriMrezu();
              const polje = poljeNaPoziciji(event.nativeEvent.pageX, event.nativeEvent.pageY);
              if (polje) vrijeme.zapocni();
              pocetakRef.current = polje;
              krajRef.current = polje;
              setPocetak(polje);
              setKraj(polje);
              setPoruka('');
            }}
            onResponderMove={(event) => {
              const polje = poljeNaPoziciji(event.nativeEvent.pageX, event.nativeEvent.pageY);
              if (polje) { krajRef.current = polje; setKraj(polje); }
            }}
            onResponderRelease={() => void provjeriOdabir()}
            onResponderTerminate={() => { pocetakRef.current = null; krajRef.current = null; setPocetak(null); setKraj(null); }}
            style={[styles.grid, { width: sirinaMreze }, dodirMreze]}
          >
            {podaci?.mreza.map((red, redIndex) => (
              <View key={redIndex} style={styles.row}>
                {red.map((slovo, kolona) => <View key={kolona} style={[styles.cell,
                  pronadjene.some((r) => r.polja.some((p) => p.red === redIndex && p.kolona === kolona)) && styles.found,
                  oznacena.some((p) => p.red === redIndex && p.kolona === kolona) && styles.selected]}><Text selectable={false} adjustsFontSizeToFit numberOfLines={1} style={styles.letter}>{slovo}</Text></View>)}
              </View>
            ))}
          </View>
          {provjerava ? <Text style={styles.note}>Provjeravamo...</Text> : poruka ? <Text style={styles.note}>{poruka}</Text> : null}
          <Text style={styles.wordsTitle}>Pronađi riječi</Text>
          <View style={styles.wordsList}>
          {podaci?.rijeci.map((rijec, index) => {
            const redniPonavljanja = podaci.rijeci.slice(0, index + 1).filter((r) => r === rijec).length;
            const pronadjena = pronadjene.filter((r) => r.rijec === rijec).length >= redniPonavljanja;
            return <View key={index} accessibilityLabel={`${rijec}, ${pronadjena ? 'pronađena' : 'nije pronađena'}`} style={[styles.wordChip, pronadjena && styles.wordFound]}><Text style={[styles.wordText, pronadjena && styles.wordTextFound]}>{pronadjena ? '✓ ' : '○ '}{rijec}</Text></View>;
          })}
          </View>
          {statusUpisa ? <Text style={styles.note}>{statusUpisa}</Text> : null}
          {podaci && podaci.rijeci.length > 0 && pronadjene.length === podaci.rijeci.length ? <Text style={styles.wordsTitle}>Bravo! Pronađene su sve riječi!</Text> : null}
          {!serverski ? <Pressable accessibilityRole="button" disabled={!profil || provjerava || statusUpisa.startsWith('Čuvamo')} onPress={() => void kreniIspocetka()} style={styles.retry}><Text style={styles.message}>Kreni ispočetka</Text></Pressable> : null}
        </ScrollView>}
      {serverski && !ucitavanje && !greska && !zavrseno ? <View style={[styles.finishArea, { paddingBottom: Math.max(insets.bottom, 8) }]}>
        {!potvrdaZavrsetka ? <Pressable accessibilityRole="button" disabled={provjerava} onPress={() => { setPoruka(''); setPotvrdaZavrsetka(true); }} style={[styles.finishButton, provjerava && styles.disabled]}><Text style={styles.finishText}>Završi osmosmjerku</Text></Pressable> : <>
          <Text style={styles.finishHint}>Sačuvat će se pronađene riječi i dosadašnji bodovi. Nastaviti?</Text>
          <View style={styles.finishActions}>
            <Pressable accessibilityRole="button" disabled={provjerava} onPress={() => void zavrsiSPostojecimBodovima()} style={[styles.finishButton, provjerava && styles.disabled]}><Text style={styles.finishText}>Da, završi</Text></Pressable>
            <Pressable accessibilityRole="button" disabled={provjerava} onPress={() => setPotvrdaZavrsetka(false)} style={styles.finishSecondary}><Text style={styles.finishText}>Nastavi tražiti</Text></Pressable>
          </View>
          {poruka ? <Text style={styles.finishError} accessibilityRole="alert">{poruka}</Text> : null}
        </>}
      </View> : null}
      {uspjeh ? <View pointerEvents="none" style={styles.celebrationOverlay}><Konfete key={uspjeh} /><Animated.View style={[stilPoruke.kartica, { transform: [{ scale: animacijaUspjeha }] }]}><Text style={stilPoruke.tekst}>{uspjeh}</Text></Animated.View></View> : null}
    </View></PozadinaIgre>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, paddingTop: 56, paddingHorizontal: 20 },
  header: { position: 'relative', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 58 },
  back: { width: 46, height: 46, borderRadius: 23, backgroundColor: '#FFF5B3', alignItems: 'center', justifyContent: 'center' },
  backText: { fontSize: 36, lineHeight: 40, color: '#317e72' },
  title: { position: 'absolute', left: 64, right: 64, textAlign: 'center', overflow: 'hidden', backgroundColor: '#F2F58C', borderWidth: 2, borderColor: '#EBAE75', borderRadius: 32, padding: 8, fontFamily: 'Baloo2_700Bold', fontSize: 26, color: '#285F56' },
  clock: { width: 56, minHeight: 48, paddingHorizontal: 2, paddingVertical: 3, borderRadius: 17, backgroundColor: '#FFF3AE', alignItems: 'center', justifyContent: 'center', zIndex: 2 },
  clockIcon: { fontSize: 16, lineHeight: 18, color: '#80575A' },
  clockText: { marginTop: 2, fontFamily: 'Baloo2_700Bold', fontSize: 14, lineHeight: 16, color: '#80575A' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20 },
  content: { alignItems: 'center', paddingTop: 10, paddingBottom: 16 },
  message: { fontFamily: 'Baloo2_400Regular', color: '#285F56', textAlign: 'center', fontSize: 18 },
  note: { fontFamily: 'Baloo2_400Regular', color: '#476D65', textAlign: 'center', fontSize: 14, marginVertical: 6 },
  instruction: { fontFamily: 'Baloo2_400Regular', color: '#476D65', textAlign: 'center', fontSize: 14, marginTop: 2, marginBottom: 8 },
  grid: { width: '100%', maxWidth: 440, backgroundColor: '#F5FCF7', padding: 6, borderRadius: 16 },
  row: { flexDirection: 'row' },
  cell: { flex: 1, aspectRatio: 1, margin: 2, backgroundColor: '#F2F58C', borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
  selected: { backgroundColor: '#F6AFA6' },
  found: { backgroundColor: '#9EDCC0' },
  letter: { fontFamily: 'Baloo2_700Bold', fontSize: 24, color: '#25665B' },
  wordsTitle: { fontFamily: 'Baloo2_700Bold', color: '#25665B', fontSize: 20, marginTop: 14, marginBottom: 6 },
  wordsList: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, width: '100%', maxWidth: 440 },
  wordChip: { backgroundColor: '#FFF3AE', borderColor: '#EBAE75', borderWidth: 1, borderRadius: 20, paddingHorizontal: 12, paddingVertical: 4 },
  wordFound: { backgroundColor: '#D8F5E8', borderColor: '#67A88E' },
  wordText: { fontFamily: 'Baloo2_700Bold', fontSize: 15, color: '#285F56', textAlign: 'center' },
  wordTextFound: { color: '#25665B' },
  stats: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginTop: 10 },
  points: { overflow: 'hidden', fontFamily: 'Baloo2_700Bold', fontSize: 15, color: '#285F56', textAlign: 'center', paddingHorizontal: 12, paddingVertical: 5, backgroundColor: '#F5FCF7', borderRadius: 18 },
  finishArea: { width: '100%', maxWidth: 440, alignSelf: 'center', alignItems: 'center', paddingTop: 6, gap: 6 },
  finishButton: { backgroundColor: '#F2F58C', borderColor: '#EBAE75', borderWidth: 2, borderRadius: 24, paddingHorizontal: 18, paddingVertical: 8 },
  finishSecondary: { backgroundColor: '#F5FCF7', borderColor: '#8FC3AC', borderWidth: 2, borderRadius: 24, paddingHorizontal: 14, paddingVertical: 8 },
  finishActions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
  finishText: { fontFamily: 'Baloo2_700Bold', fontSize: 15, color: '#285F56', textAlign: 'center' },
  finishHint: { fontFamily: 'Baloo2_400Regular', fontSize: 14, color: '#285F56', textAlign: 'center' },
  finishError: { fontFamily: 'Baloo2_700Bold', fontSize: 13, color: '#A94040', textAlign: 'center' },
  disabled: { opacity: 0.5 },
  retry: { backgroundColor: '#FFF3AE', borderRadius: 20, paddingHorizontal: 20, paddingVertical: 10, marginTop: 18 },
  celebrationOverlay: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, zIndex: 30, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
});
