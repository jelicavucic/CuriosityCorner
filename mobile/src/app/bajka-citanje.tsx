import { Text } from '@/tekst';
import { usePismo } from '@/pismo';
import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator, FlatList, Image, ImageBackground, type NativeScrollEvent, type NativeSyntheticEvent,
  ScrollView, StyleSheet, TouchableOpacity, useWindowDimensions, View,
} from 'react-native';

import { adresaFajla, type Bajka, izaberiApi, noviUUID } from '@/api/igre-api';
import { NavigacijaIgre } from '@/components/igre/navigacija-igre';
import { podijeliNaStranice, znakovaPoStranici } from '@/igre/stranice-bajke';

const VELICINA_FONTA = 26;
const VISINA_REDA = 38;
const SPREMANJE_NA_SVAKIH_SEKUNDI = 10;

type Stranica = { vrsta: 'naslovna' } | { vrsta: 'tekst'; tekst: string };

function AudioKontrola({ uri, pocetnaPozicija, onPozicija, zaustavljeno }: {
  uri: string;
  pocetnaPozicija: number;
  onPozicija: (sekunde: number) => void;
  zaustavljeno: boolean;
}) {
  const izvor = useMemo(() => ({ uri }), [uri]);
  const { t } = usePismo();
  const player = useAudioPlayer(izvor, { updateInterval: 500 });
  const status = useAudioPlayerStatus(player);
  const pokrenut = useRef(false);
  const zadnjaPozicija = useRef(pocetnaPozicija);
  const zadnjeSpremljeno = useRef(pocetnaPozicija);
  const bioJePustan = useRef(false);
  const onPozicijaRef = useRef(onPozicija);
  onPozicijaRef.current = onPozicija;

  useEffect(() => { void setAudioModeAsync({ playsInSilentMode: true }).catch(() => undefined); }, []);

  useEffect(() => {
    if (pokrenut.current) zadnjaPozicija.current = status.currentTime;
    if (status.didJustFinish) {
      zadnjaPozicija.current = 0;
      zadnjeSpremljeno.current = 0;
      onPozicijaRef.current(0);
    } else if (status.playing && status.currentTime - zadnjeSpremljeno.current >= SPREMANJE_NA_SVAKIH_SEKUNDI) {
      zadnjeSpremljeno.current = status.currentTime;
      onPozicijaRef.current(status.currentTime);
    } else if (bioJePustan.current && !status.playing && pokrenut.current) {
      zadnjeSpremljeno.current = status.currentTime;
      onPozicijaRef.current(status.currentTime);
    }
    bioJePustan.current = status.playing;
  }, [status.playing, status.currentTime, status.didJustFinish]);

  useEffect(() => () => {
    if (pokrenut.current && zadnjaPozicija.current !== zadnjeSpremljeno.current) {
      onPozicijaRef.current(zadnjaPozicija.current);
    }
  }, []);

  useEffect(() => { if (zaustavljeno) player.pause(); }, [zaustavljeno, player]);

  const pritisnuto = async () => {
    if (status.playing) {
      player.pause();
      return;
    }
    if (!pokrenut.current) {
      pokrenut.current = true;
      if (pocetnaPozicija > 0) await player.seekTo(pocetnaPozicija);
    }
    player.play();
  };

  return (
    <TouchableOpacity accessibilityRole="button" style={styles.audio} onPress={() => void pritisnuto()}
      disabled={zaustavljeno}>
      <Text style={styles.audioTekst}>{status.playing ? t('⏸ Pauza') : t('🔊 Slušaj bajku')}</Text>
    </TouchableOpacity>
  );
}

export default function BajkaCitanjeScreen() {
  const { idPokusajaAktivnosti, probno } = useLocalSearchParams<{ idPokusajaAktivnosti?: string; probno?: string }>();
  const { pismo, t } = usePismo();
  const router = useRouter();
  const { width, height } = useWindowDimensions();
  const jeProbno = probno === '1';
  const idPokusaja = Number(idPokusajaAktivnosti ?? 0);
  const prethodniId = useRef(idPokusaja);
  const api = useMemo(() => izaberiApi(jeProbno, pismo), [jeProbno, pismo]);

  const [bajka, setBajka] = useState<Bajka>();
  const [ucitavanje, setUcitavanje] = useState(true);
  const [greska, setGreska] = useState<string>();
  const [pokusaj, setPokusaj] = useState(0);
  const [indeks, setIndeks] = useState(0);
  const [zavrseno, setZavrseno] = useState(false);
  const [bodovi, setBodovi] = useState<number>();
  const [saljem, setSaljem] = useState(false);
  const [greskaZavrsetka, setGreskaZavrsetka] = useState<string>();
  const lista = useRef<FlatList<Stranica>>(null);
  const idZavrsetka = useRef(noviUUID()); // isti UUID pri ponovnom pokušaju: bodovi se ne dodjeljuju dvaput

  useEffect(() => {
    if (!jeProbno && !idPokusaja) {
      setGreska('Nedostaje ID pokušaja aktivnosti.');
      setUcitavanje(false);
      return;
    }
    let otkazano = false;
    setUcitavanje(true);
    if (prethodniId.current !== idPokusaja) {
      prethodniId.current = idPokusaja;
      setBajka(undefined);
      setIndeks(0);
    }
    setGreska(undefined);
    api.bajka(idPokusaja)
      .then((podaci) => {
        if (otkazano) return;
        setBajka(podaci);
        setZavrseno(podaci.zavrseno);
      })
      .catch((e) => {
        if (otkazano) return;
        setBajka(undefined);
        setGreska(e instanceof Error ? e.message : 'Učitavanje nije uspjelo.');
      })
      .finally(() => { if (!otkazano) setUcitavanje(false); });
    return () => { otkazano = true; };
  }, [api, idPokusaja, jeProbno, pokusaj]);

  const stranice = useMemo<Stranica[]>(() => {
    if (!bajka) return [];
    const tekstStranice = podijeliNaStranice(bajka.tekst, znakovaPoStranici(width, height, VELICINA_FONTA, VISINA_REDA));
    return [{ vrsta: 'naslovna' }, ...tekstStranice.map((tekst) => ({ vrsta: 'tekst' as const, tekst }))];
  }, [bajka, width, height]);

  useEffect(() => {
    if (stranice.length && indeks >= stranice.length) {
      const zadnja = stranice.length - 1;
      setIndeks(zadnja);
      lista.current?.scrollToIndex({ index: zadnja, animated: false });
    }
  }, [indeks, stranice.length]);

  const idiNa = useCallback((novi: number) => {
    const granicni = Math.min(Math.max(novi, 0), stranice.length - 1);
    lista.current?.scrollToIndex({ index: granicni, animated: true });
    setIndeks(granicni);
  }, [stranice.length]);

  const naKrajuPrevlacenja = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    setIndeks(Math.round(e.nativeEvent.contentOffset.x / width));
  };

  const spremiPoziciju = useCallback((sekunde: number) => {
    if (zavrseno) return;
    api.spremiPoziciju(idPokusaja, sekunde).catch(() => undefined); // nastavak slušanja nije kritičan
  }, [api, idPokusaja, zavrseno]);

  const zavrsi = async () => {
    if (saljem || zavrseno) return;
    setSaljem(true);
    setGreskaZavrsetka(undefined);
    try {
      const odgovor = await api.zavrsiBajku(idPokusaja, idZavrsetka.current);
      setBodovi(odgovor.osvojeniBodovi);
      setZavrseno(true);
    } catch (e) {
      setGreskaZavrsetka(e instanceof Error ? e.message : 'Završetak nije uspio.');
    } finally {
      setSaljem(false);
    }
  };

  const audioUri = adresaFajla(bajka?.putanjaAudioZapisa ?? null);
  const naslovnaSlika = adresaFajla(bajka?.putanjaNaslovneSlike ?? null);
  const naZadnjoj = stranice.length > 0 && indeks === stranice.length - 1;

  const prikaziStranicu = ({ item }: { item: Stranica }) => (
    <View style={{ width }}>
      <ScrollView contentContainerStyle={styles.stranica}>
        <View style={styles.kartica}>
          {item.vrsta === 'naslovna' ? (
            <>
              {naslovnaSlika && <Image source={{ uri: naslovnaSlika }} style={styles.naslovnaSlika}
                resizeMode="contain" accessibilityLabel={t('Naslovna slika bajke')} />}
              <Text accessibilityRole="header" style={styles.naslovBajke}>{bajka?.naslov}</Text>
              <Text style={styles.savjet}>{t('Prevuci prstom ulijevo za sljedeću stranicu.')}</Text>
            </>
          ) : (
            <Text style={styles.tekstBajke}>{item.tekst}</Text>
          )}
        </View>
      </ScrollView>
    </View>
  );

  return (
    <ImageBackground source={require('../../assets/images/pozadinaBajke.png')} resizeMode="cover" style={styles.background}>
      <NavigacijaIgre disabled={saljem} />
      <View style={styles.zaglavlje}>
        {jeProbno && <Text style={styles.probno}>{t('Probni podaci')}</Text>}
        {audioUri && (
          <AudioKontrola uri={audioUri} pocetnaPozicija={bajka?.posljednjaPozicijaSekunde ?? 0}
            onPozicija={spremiPoziciju} zaustavljeno={zavrseno} />
        )}
      </View>

      {ucitavanje && !bajka ? (
        <ActivityIndicator accessibilityLabel={t('Učitavanje')} size="large" color="#472c50" style={styles.razmak} />
      ) : !bajka ? (
        <View style={[styles.poruka, styles.razmak]}>
          <Text style={styles.tekst}>{t(greska ?? 'Bajka trenutno nije dostupna.')}</Text>
          <TouchableOpacity accessibilityRole="button" onPress={() => setPokusaj((n) => n + 1)}>
            <Text style={styles.akcija}>{t('Pokušaj ponovo')}</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <>
          <FlatList
            key={`${width}`}
            ref={lista}
            data={stranice}
            renderItem={prikaziStranicu}
            keyExtractor={(_, i) => String(i)}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
            onMomentumScrollEnd={naKrajuPrevlacenja}
            style={styles.lista}
          />

          <View style={styles.traka}>
            <TouchableOpacity accessibilityRole="button" disabled={indeks === 0} onPress={() => idiNa(indeks - 1)}
              style={[styles.dugme, indeks === 0 && styles.dugmeOnemoguceno]}>
              <Text numberOfLines={1} adjustsFontSizeToFit style={styles.dugmeTekst}>{t('Prethodna')}</Text>
            </TouchableOpacity>
            <Text numberOfLines={1} adjustsFontSizeToFit style={styles.brojStranice} accessibilityLiveRegion="polite">
              {indeks + 1}{t(' od ')}{stranice.length}
            </Text>
            {naZadnjoj ? (
              <TouchableOpacity accessibilityRole="button" disabled={saljem || zavrseno} onPress={() => void zavrsi()}
                style={[styles.dugme, styles.dugmeZavrsi, (saljem || zavrseno) && styles.dugmeOnemoguceno]}>
                <Text numberOfLines={1} adjustsFontSizeToFit style={styles.dugmeTekst}>{zavrseno ? t('Završeno') : t('Završi')}</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity accessibilityRole="button" onPress={() => idiNa(indeks + 1)} style={styles.dugme}>
                <Text numberOfLines={1} adjustsFontSizeToFit style={styles.dugmeTekst}>{t('Sljedeća')}</Text>
              </TouchableOpacity>
            )}
          </View>
          {greskaZavrsetka && <Text style={[styles.tekst, styles.greskaZavrsetka]}>{t(greskaZavrsetka)}</Text>}
        </>
      )}

      {zavrseno && bodovi !== undefined && (
        <View style={styles.zastor} accessibilityViewIsModal>
          <View style={styles.cestitka}>
            <Text style={styles.cestitkaNaslov}>{t('Bravo!')}</Text>
            <Text style={styles.tekst}>{t('Pročitao si bajku i osvojio ')}{bodovi}{t(' bodova.')}</Text>
            <TouchableOpacity accessibilityRole="button" style={styles.dugme}
              onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}>
              <Text numberOfLines={1} adjustsFontSizeToFit style={styles.dugmeTekst}>{t('Nastavi')}</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  background: { flex: 1, width: '100%', height: '100%' },
  zaglavlje: { marginTop: 140, alignItems: 'center', minHeight: 56, gap: 4 },
  probno: { lineHeight: 20, color: '#472c50', fontFamily: 'Baloo2_400Regular', fontSize: 14 },
  audio: { width: 210, alignItems: 'center', backgroundColor: '#F2F58C', borderRadius: 30, borderWidth: 2, borderColor: '#33d3b3', paddingVertical: 8, paddingHorizontal: 24 },
  audioTekst: { lineHeight: 28, color: '#472c50', fontFamily: 'Baloo2_700Bold', fontSize: 20 },
  razmak: { marginTop: 40 },
  lista: { flex: 1 },
  stranica: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 20, paddingVertical: 12 },
  kartica: {
    backgroundColor: '#fff8ecf2', borderRadius: 28, borderWidth: 3, borderColor: '#33d3b3', padding: 24,
    alignItems: 'center',
  },
  naslovnaSlika: { width: 220, height: 220, marginBottom: 16, borderRadius: 20 },
  naslovBajke: { color: '#472c50', fontFamily: 'Baloo2_700Bold', fontSize: 38, textAlign: 'center' },
  savjet: { marginTop: 12, color: '#60646C', fontFamily: 'Baloo2_400Regular', fontSize: 16, textAlign: 'center' },
  tekstBajke: { color: '#472c50', fontFamily: 'Baloo2_400Regular', fontSize: VELICINA_FONTA, lineHeight: VISINA_REDA },
  traka: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingBottom: 28, paddingTop: 8 },
  dugme: { backgroundColor: '#f48794', borderRadius: 30, paddingVertical: 10, paddingHorizontal: 4, width: '36%', maxWidth: 150, alignItems: 'center' },
  dugmeZavrsi: { backgroundColor: '#33a95a' },
  dugmeOnemoguceno: { opacity: 0.35 },
  dugmeTekst: { lineHeight: 28, color: '#fff', fontFamily: 'Baloo2_700Bold', fontSize: 20 },
  brojStranice: { color: '#472c50', fontFamily: 'Baloo2_700Bold', fontSize: 22, backgroundColor: '#F2F58C', borderRadius: 20, width: '26%', textAlign: 'center', lineHeight: 32 },
  poruka: { backgroundColor: '#fff1e9', borderRadius: 16, padding: 14, maxWidth: '90%', alignSelf: 'center' },
  tekst: { color: '#472c50', fontSize: 18, fontFamily: 'Baloo2_400Regular', textAlign: 'center' },
  akcija: { marginTop: 10, color: '#472c50', fontSize: 18, fontFamily: 'Baloo2_700Bold', textAlign: 'center' },
  greskaZavrsetka: { paddingBottom: 12 },
  zastor: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, backgroundColor: '#0006', alignItems: 'center', justifyContent: 'center', padding: 24, zIndex: 20 },
  cestitka: { backgroundColor: '#F2F58C', borderRadius: 30, padding: 28, alignItems: 'center', gap: 12, maxWidth: 340 },
  cestitkaNaslov: { color: '#f48794', fontFamily: 'Baloo2_700Bold', fontSize: 44 },
});
