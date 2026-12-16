import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator, AppState, Image, ImageBackground, Pressable, ScrollView, StyleSheet, Text,
  TouchableOpacity, View,
} from 'react-native';

import { adresaFajla, type Bajka, izaberiApi, noviUUID } from '@/api/igre-api';
import { NavigacijaIgre } from '@/components/igre/navigacija-igre';
import { formatirajVrijeme } from '@/igre/vrijeme';

const SPREMANJE_NA_SVAKIH_SEKUNDI = 5;
const SKOK_SEKUNDI = 10;

function Slusalica({ uri, naslov, slika, pocetnaPozicija, onPozicija, onKraj }: {
  uri: string;
  naslov: string;
  slika?: string;
  pocetnaPozicija: number;
  onPozicija: (sekunde: number) => void;
  onKraj: () => void;
}) {
  const izvor = useMemo(() => ({ uri }), [uri]);
  const player = useAudioPlayer(izvor, { updateInterval: 500 });
  const status = useAudioPlayerStatus(player);
  const [sirinaTrake, setSirinaTrake] = useState(0);
  const [predugo, setPredugo] = useState(false);
  const [nastavljenoOd, setNastavljenoOd] = useState(0);

  const obnovljeno = useRef(false);
  const korisnikJeUpravljao = useRef(false); // do tada se ne piše u bazu (da se ne prepiše sačuvana pozicija)
  const zadnja = useRef(pocetnaPozicija);
  const zadnjeSpremljeno = useRef(pocetnaPozicija);
  const bioJePustan = useRef(false);
  const krajPoslan = useRef(false);
  const onPozicijaRef = useRef(onPozicija);
  const onKrajRef = useRef(onKraj);
  onPozicijaRef.current = onPozicija;
  onKrajRef.current = onKraj;

  const spremi = useCallback(() => {
    if (!korisnikJeUpravljao.current) return;
    zadnjeSpremljeno.current = zadnja.current;
    onPozicijaRef.current(zadnja.current);
  }, []);

  useEffect(() => { void setAudioModeAsync({ playsInSilentMode: true }).catch(() => undefined); }, []);

  useEffect(() => {
    const cekanje = setTimeout(() => setPredugo(true), 10_000);
    return () => clearTimeout(cekanje);
  }, []);

  // Čim se zvuk učita, vrati se na sačuvanu minutu (bez automatskog puštanja).
  useEffect(() => {
    if (!status.isLoaded || obnovljeno.current) return;
    obnovljeno.current = true;
    const kraj = status.duration > 0 ? status.duration : Infinity;
    if (pocetnaPozicija > 0 && pocetnaPozicija < kraj - 2) {
      setNastavljenoOd(pocetnaPozicija);
      void player.seekTo(pocetnaPozicija).catch(() => undefined);
    }
  }, [status.isLoaded, status.duration, pocetnaPozicija, player]);

  useEffect(() => {
    if (!obnovljeno.current) return;
    if (status.didJustFinish) {
      if (!krajPoslan.current) {
        krajPoslan.current = true;
        onKrajRef.current();
      }
      return;
    }
    if (korisnikJeUpravljao.current) zadnja.current = status.currentTime;
    const pauziran = bioJePustan.current && !status.playing;
    if (pauziran || (status.playing && Math.abs(status.currentTime - zadnjeSpremljeno.current) >= SPREMANJE_NA_SVAKIH_SEKUNDI)) {
      spremi();
    }
    bioJePustan.current = status.playing;
  }, [status.playing, status.currentTime, status.didJustFinish, spremi]);

  // Dijete zaključa telefon ili izađe iz aplikacije: sačuvaj minutu.
  useEffect(() => {
    const pretplata = AppState.addEventListener('change', (stanje) => {
      if (stanje !== 'active') spremi();
    });
    return () => pretplata.remove();
  }, [spremi]);

  useEffect(() => () => {
    if (korisnikJeUpravljao.current && zadnja.current !== zadnjeSpremljeno.current) {
      onPozicijaRef.current(zadnja.current);
    }
  }, []);

  const idiNa = async (sekunde: number) => {
    const granica = status.duration > 0 ? status.duration - 0.5 : sekunde;
    const cilj = Math.min(Math.max(sekunde, 0), Math.max(granica, 0));
    korisnikJeUpravljao.current = true;
    zadnja.current = cilj;
    setNastavljenoOd(0);
    try {
      await player.seekTo(cilj);
    } finally {
      spremi();
    }
  };

  const pustiIliPauziraj = async () => {
    korisnikJeUpravljao.current = true;
    setNastavljenoOd(0);
    if (status.playing) {
      player.pause();
      return;
    }
    if (status.duration > 0 && status.currentTime >= status.duration - 0.5) await player.seekTo(0);
    player.play();
  };

  const napredak = status.duration > 0 ? Math.min(1, status.currentTime / status.duration) : 0;
  const spremno = status.isLoaded;

  return (
    <View style={styles.kartica}>
      {slika && <Image source={{ uri: slika }} style={styles.slika} resizeMode="contain" accessibilityLabel="Naslovna slika bajke" />}
      <Text accessibilityRole="header" style={styles.naslovBajke}>{naslov}</Text>

      {!spremno ? (
        <Text style={styles.savjet}>
          {predugo ? 'Zvuk se ne učitava. Provjeri vezu i vrati se ponovo.' : 'Učitavanje zvuka…'}
        </Text>
      ) : nastavljenoOd > 0 ? (
        <Text style={styles.savjet}>Nastavljamo od {formatirajVrijeme(nastavljenoOd)}.</Text>
      ) : null}

      <Pressable accessibilityRole="adjustable" accessibilityLabel="Napredak slušanja"
        accessibilityValue={{ text: `${formatirajVrijeme(status.currentTime)} od ${formatirajVrijeme(status.duration)}` }}
        disabled={!spremno} onLayout={(e) => setSirinaTrake(e.nativeEvent.layout.width)}
        onPress={(e) => { if (sirinaTrake > 0) void idiNa((e.nativeEvent.locationX / sirinaTrake) * status.duration); }}
        style={styles.trakaOkvir}>
        <View style={styles.traka}>
          <View style={[styles.trakaPuna, { width: `${napredak * 100}%` }]} />
        </View>
      </Pressable>
      <View style={styles.vremena}>
        <Text style={styles.vrijeme}>{formatirajVrijeme(status.currentTime)}</Text>
        <Text style={styles.vrijeme}>{formatirajVrijeme(status.duration)}</Text>
      </View>

      <View style={styles.kontrole}>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel={`Nazad ${SKOK_SEKUNDI} sekundi`} disabled={!spremno}
          onPress={() => void idiNa(status.currentTime - SKOK_SEKUNDI)} style={[styles.mala, !spremno && styles.onemoguceno]}>
          <Text style={styles.malaTekst}>−{SKOK_SEKUNDI} s</Text>
        </TouchableOpacity>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel={status.playing ? 'Pauza' : 'Slušaj'} disabled={!spremno}
          onPress={() => void pustiIliPauziraj()} style={[styles.velika, !spremno && styles.onemoguceno]}>
          <Text style={styles.velikaTekst}>{status.playing ? '⏸' : '▶'}</Text>
        </TouchableOpacity>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel={`Naprijed ${SKOK_SEKUNDI} sekundi`} disabled={!spremno}
          onPress={() => void idiNa(status.currentTime + SKOK_SEKUNDI)} style={[styles.mala, !spremno && styles.onemoguceno]}>
          <Text style={styles.malaTekst}>+{SKOK_SEKUNDI} s</Text>
        </TouchableOpacity>
      </View>
      <TouchableOpacity accessibilityRole="button" disabled={!spremno} onPress={() => void idiNa(0)}>
        <Text style={styles.akcija}>Od početka</Text>
      </TouchableOpacity>
    </View>
  );
}

export default function BajkaSlusanjeScreen() {
  const { idPokusajaAktivnosti, probno, audioUrl } =
    useLocalSearchParams<{ idPokusajaAktivnosti?: string; probno?: string; audioUrl?: string }>();
  const router = useRouter();
  const jeProbno = probno === '1';
  const idPokusaja = Number(idPokusajaAktivnosti ?? 0);
  const api = useMemo(() => izaberiApi(jeProbno), [jeProbno]);

  const [bajka, setBajka] = useState<Bajka>();
  const [ucitavanje, setUcitavanje] = useState(true);
  const [greska, setGreska] = useState<string>();
  const [pokusaj, setPokusaj] = useState(0);
  const [zavrseno, setZavrseno] = useState(false);
  const [bodovi, setBodovi] = useState<number>();
  const [greskaZavrsetka, setGreskaZavrsetka] = useState<string>();
  const zavrsenoRef = useRef(false);
  const saljem = useRef(false);
  const idZavrsetka = useRef(noviUUID()); // isti UUID pri ponovnom pokušaju: bodovi se ne dodjeljuju dvaput

  useEffect(() => {
    if (!jeProbno && !idPokusaja) {
      setGreska('Nedostaje ID pokušaja aktivnosti.');
      setUcitavanje(false);
      return;
    }
    let otkazano = false;
    setUcitavanje(true);
    setGreska(undefined);
    api.bajka(idPokusaja)
      .then((podaci) => {
        if (otkazano) return;
        setBajka(podaci);
        setZavrseno(podaci.zavrseno);
        zavrsenoRef.current = podaci.zavrseno;
      })
      .catch((e) => { if (!otkazano) setGreska(e instanceof Error ? e.message : 'Učitavanje nije uspjelo.'); })
      .finally(() => { if (!otkazano) setUcitavanje(false); });
    return () => { otkazano = true; };
  }, [api, idPokusaja, jeProbno, pokusaj]);

  const spremiPoziciju = useCallback((sekunde: number) => {
    if (zavrsenoRef.current) return;
    api.spremiPoziciju(idPokusaja, { sekunde }).catch(() => undefined); // nastavak slušanja nije kritičan
  }, [api, idPokusaja]);

  // Bajka je poslušana do kraja: evidentiraj završetak (bodovi).
  const zavrsi = useCallback(async () => {
    if (saljem.current || zavrsenoRef.current) return;
    saljem.current = true;
    setGreskaZavrsetka(undefined);
    try {
      const odgovor = await api.zavrsiBajku(idPokusaja, idZavrsetka.current);
      setBodovi(odgovor.osvojeniBodovi);
      zavrsenoRef.current = true;
      setZavrseno(true);
    } catch (e) {
      setGreskaZavrsetka(e instanceof Error ? e.message : 'Završetak nije uspio.');
    } finally {
      saljem.current = false;
    }
  }, [api, idPokusaja]);

  const audioUri = adresaFajla(bajka?.putanjaAudioZapisa ?? null) ?? (jeProbno ? audioUrl : undefined);
  const naslovnaSlika = adresaFajla(bajka?.putanjaNaslovneSlike ?? null);

  return (
    <ImageBackground source={require('../../assets/images/pozadinaBajke.png')} resizeMode="cover" style={styles.background}>
      <NavigacijaIgre />
      <ScrollView contentContainerStyle={styles.sadrzaj}>
        {jeProbno && <Text style={styles.probno}>Probni podaci</Text>}
        {ucitavanje ? (
          <ActivityIndicator accessibilityLabel="Učitavanje" size="large" color="#472c50" style={styles.razmak} />
        ) : !bajka ? (
          <View style={[styles.poruka, styles.razmak]}>
            <Text style={styles.tekst}>{greska ?? 'Bajka trenutno nije dostupna.'}</Text>
            <TouchableOpacity accessibilityRole="button" onPress={() => setPokusaj((n) => n + 1)}>
              <Text style={styles.akcija}>Pokušaj ponovo</Text>
            </TouchableOpacity>
          </View>
        ) : !audioUri ? (
          <View style={[styles.poruka, styles.razmak]}>
            <Text style={styles.tekst}>Ova bajka nema audio zapis. Možeš je pročitati.</Text>
          </View>
        ) : (
          <>
            <Slusalica uri={audioUri} naslov={bajka.naslov} slika={naslovnaSlika}
              pocetnaPozicija={bajka.posljednjaPozicijaSekunde} onPozicija={spremiPoziciju} onKraj={() => void zavrsi()} />
            {greskaZavrsetka && (
              <View style={styles.poruka}>
                <Text style={styles.tekst}>{greskaZavrsetka}</Text>
                <TouchableOpacity accessibilityRole="button" onPress={() => void zavrsi()}>
                  <Text style={styles.akcija}>Pokušaj ponovo</Text>
                </TouchableOpacity>
              </View>
            )}
          </>
        )}
      </ScrollView>

      {zavrseno && bodovi !== undefined && (
        <View style={styles.zastor} accessibilityViewIsModal>
          <View style={styles.cestitka}>
            <Text style={styles.cestitkaNaslov}>Bravo!</Text>
            <Text style={styles.tekst}>Poslušao si bajku do kraja i osvojio {bodovi} bodova.</Text>
            <TouchableOpacity accessibilityRole="button" style={styles.dugme}
              onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}>
              <Text style={styles.dugmeTekst}>Nastavi</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  background: { flex: 1, width: '100%', height: '100%' },
  sadrzaj: { alignItems: 'center', paddingTop: 140, paddingBottom: 40, paddingHorizontal: 20 },
  probno: { color: '#472c50', fontFamily: 'Baloo2_400Regular', fontSize: 14, marginBottom: 8 },
  razmak: { marginTop: 40 },
  kartica: {
    width: '100%', maxWidth: 480, backgroundColor: '#fff8ecf2', borderRadius: 28, borderWidth: 3,
    borderColor: '#33d3b3', padding: 24, alignItems: 'center',
  },
  slika: { width: 200, height: 200, marginBottom: 12, borderRadius: 20 },
  naslovBajke: { color: '#472c50', fontFamily: 'Baloo2_700Bold', fontSize: 32, textAlign: 'center' },
  savjet: { marginTop: 8, color: '#60646C', fontFamily: 'Baloo2_400Regular', fontSize: 16, textAlign: 'center' },
  trakaOkvir: { width: '100%', paddingVertical: 14, marginTop: 8 },
  traka: { height: 12, borderRadius: 6, backgroundColor: '#d9efe9', overflow: 'hidden' },
  trakaPuna: { height: '100%', backgroundColor: '#33d3b3' },
  vremena: { width: '100%', flexDirection: 'row', justifyContent: 'space-between' },
  vrijeme: { color: '#472c50', fontFamily: 'Baloo2_700Bold', fontSize: 18 },
  kontrole: { flexDirection: 'row', alignItems: 'center', gap: 18, marginTop: 14 },
  velika: { width: 84, height: 84, borderRadius: 42, backgroundColor: '#f48794', alignItems: 'center', justifyContent: 'center' },
  velikaTekst: { color: '#fff', fontSize: 38 },
  mala: { backgroundColor: '#F2F58C', borderRadius: 24, borderWidth: 2, borderColor: '#33d3b3', paddingVertical: 8, paddingHorizontal: 14 },
  malaTekst: { color: '#472c50', fontFamily: 'Baloo2_700Bold', fontSize: 18 },
  onemoguceno: { opacity: 0.35 },
  poruka: { backgroundColor: '#fff1e9', borderRadius: 16, padding: 14, maxWidth: '90%', marginTop: 16 },
  tekst: { color: '#472c50', fontSize: 18, fontFamily: 'Baloo2_400Regular', textAlign: 'center' },
  akcija: { marginTop: 12, color: '#472c50', fontSize: 18, fontFamily: 'Baloo2_700Bold', textAlign: 'center' },
  zastor: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, backgroundColor: '#0006', alignItems: 'center', justifyContent: 'center', padding: 24, zIndex: 20 },
  cestitka: { backgroundColor: '#F2F58C', borderRadius: 30, padding: 28, alignItems: 'center', gap: 12, maxWidth: 340 },
  cestitkaNaslov: { color: '#f48794', fontFamily: 'Baloo2_700Bold', fontSize: 44 },
  dugme: { marginTop: 8, backgroundColor: '#f48794', borderRadius: 30, paddingVertical: 10, paddingHorizontal: 36 },
  dugmeTekst: { color: '#fff', fontFamily: 'Baloo2_700Bold', fontSize: 22 },
});
