import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Pressable, Image, ScrollView, StyleSheet, Text, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ApiError, apiGet, apiPost } from '@/api/client';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/async-state';
import { procitajMaksimum, useSacuvajProbniRezultat } from '@/lib/probni-bodovi';
import { noviUUID } from '@/api/igre-api';
import { mobilniApi, provjeriOdgovor as provjeriHttpOdgovor } from '@/mobilni-api';
import { NazadNaNivo } from '@/components/nazad-na-nivo';
import { PozadinaIgre } from '@/components/pozadina-igre';

type Pitanje = {
  idAktivnosti: number;
  idSadrzaja: number;
  odgovori: { id: number; idSadrzaja: number; redniBroj: number }[];
};
type Sadrzaj = { id: number; tekst: string | null; putanjaSlike: string | null; alternativniTekst: string | null };
type Provjera = { tacan: boolean; objasnjenje: string | null };

const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, '');

function punaPutanjaSlike(path: string | null) {
  if (!path) return undefined;
  if (/^https?:\/\//i.test(path)) return path;
  return API_BASE_URL ? `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}` : undefined;
}

function KarticaOdgovora({ sadrzaj, odabran, rezultat, disabled, onPress, visina, izmjeri }: {
  sadrzaj: Sadrzaj;
  odabran: boolean;
  rezultat: Provjera | null;
  disabled: boolean;
  onPress: () => void;
  visina: number;
  izmjeri: (height: number) => void;
}) {
  const pomak = useRef(new Animated.Value(0)).current;
  const pritisni = (toValue: number) => {
    Animated.timing(pomak, { toValue, duration: 95, useNativeDriver: true }).start();
  };
  const uri = punaPutanjaSlike(sadrzaj.putanjaSlike);
  const tekst = sadrzaj.tekst || (!uri ? `Sadržaj ${sadrzaj.id}` : null);
  const boja = rezultat ? (rezultat.tacan ? styles.correctText : styles.incorrectText) : null;

  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected: odabran, disabled }}
      disabled={disabled}
      onPress={onPress}
      onPressIn={() => pritisni(4)}
      onPressOut={() => pritisni(0)}
      style={[styles.base, odabran && styles.selectedBase, rezultat && (rezultat.tacan ? styles.green : styles.red)]}
    >
      <Animated.View style={[
        styles.answer,
        { minHeight: visina, transform: [{ translateY: pomak }] },
        odabran && styles.selected,
        rezultat && (rezultat.tacan ? styles.correct : styles.incorrect),
      ]}>
        <View style={styles.content} onLayout={e => izmjeri(Math.ceil(e.nativeEvent.layout.height) + 6)}>
          {uri && <Image source={{ uri }} resizeMode="contain" style={styles.answerImage}
            accessibilityLabel={sadrzaj.alternativniTekst ?? tekst ?? 'Odgovor'} />}
          {tekst && <Text style={[styles.answerText, boja]}>{tekst}</Text>}
        </View>
        {rezultat && <Text style={[styles.mark, boja]}>{rezultat.tacan ? '✓' : '×'}</Text>}
      </Animated.View>
    </Pressable>
  );
}

export default function PitanjeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { height, width, fontScale } = useWindowDimensions();
  const prostor = height - insets.top - insets.bottom;
  const kompaktno = prostor < 700 || width < 360;
  const [visinaKartice, setVisinaKartice] = useState(0);
  const params = useLocalSearchParams<{ id?: string | string[]; bodovi?: string | string[]; idPokusajaAktivnosti?: string }>();
  const idPokusaja = params.idPokusajaAktivnosti;
  const serverski = idPokusaja !== undefined;
  const zahtjev = useRef<{ odgovor: number; id: string } | null>(null);
  const rawId = Array.isArray(params.id) ? params.id[0] : params.id;
  const activityId = Number(rawId);
  useEffect(() => setVisinaKartice(0), [width, fontScale, activityId]);
  const validId = Number.isInteger(activityId) && activityId > 0;

  const [pitanje, setPitanje] = useState<Pitanje | null>(null);
  const [sadrzaji, setSadrzaji] = useState<Record<number, Sadrzaj>>({});
  const [izabranOdgovor, setIzabranOdgovor] = useState<number | null>(null);
  const [rezultat, setRezultat] = useState<Provjera | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [greskaPoteza, setGreskaPoteza] = useState<string | null>(null);
  const [provjeraUToku, setProvjeraUToku] = useState(false);
  const [greske, setGreske] = useState(0);
  const maksimum = procitajMaksimum(params.bodovi);
  const bodovi = maksimum === null ? null : Math.max(0, maksimum - greske * Math.ceil(maksimum / 5));
  const porukaBodova = useSacuvajProbniRezultat('pitanje', activityId, bodovi, !serverski && Boolean(rezultat?.tacan));

  useEffect(() => {
    if (!serverski || !rezultat?.tacan) return;
    const timer = setTimeout(() => { if (router.canGoBack()) router.back(); }, 2200);
    return () => clearTimeout(timer);
  }, [serverski, rezultat?.tacan, router]);

  const ucitaj = useCallback(async () => {
    if (!validId) {
      setError('Nedostaje ispravan ID aktivnosti za pitanje.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const podaci = await apiGet<Pitanje>(`/api/aktivnosti/${activityId}/pitanje`);
      if (!Array.isArray(podaci.odgovori)) throw new ApiError('Pitanje nema očekivani format.');
      const ids = [...new Set([podaci.idSadrzaja, ...podaci.odgovori.map(({ idSadrzaja }) => idSadrzaja)])];
      const zapisi = await Promise.all(ids.map((id) => apiGet<Sadrzaj>(`/api/sadrzaji/${id}`)));
      setPitanje(podaci);
      setSadrzaji(Object.fromEntries(zapisi.map((zapis) => [zapis.id, zapis])));
      setIzabranOdgovor(null);
      setRezultat(null);
      if (serverski) {
        if (!idPokusaja || !/^\d+$/.test(idPokusaja)) throw new Error('Pokušaj nije ispravan.');
        const odgovor = await mobilniApi(`/api/pokusaji-aktivnosti/${idPokusaja}`, { method: 'GET' });
        await provjeriHttpOdgovor(odgovor, 'Pokušaj nije moguće učitati.');
        const stanje = await odgovor.json();
        setGreske(stanje.potezi.filter((p: { vrsta: string; tacno: boolean }) => p.vrsta === 'odgovori' && !p.tacno).length);
      } else setGreske(0);
      setGreskaPoteza(null);
    } catch (uzrok) {
      setError(uzrok instanceof Error ? uzrok.message : 'Učitavanje pitanja nije uspjelo.');
    } finally {
      setLoading(false);
    }
  }, [activityId, validId, serverski, idPokusaja]);

  useEffect(() => {
    void ucitaj();
  }, [ucitaj]);

  const sviSadrzajiUcitani = useMemo(
    () => Boolean(pitanje && sadrzaji[pitanje.idSadrzaja] && pitanje.odgovori.every(({ idSadrzaja }) => sadrzaji[idSadrzaja])),
    [pitanje, sadrzaji],
  );

  const provjeriOdgovor = async () => {
    if (!pitanje || izabranOdgovor === null || provjeraUToku) return;
    setProvjeraUToku(true);
    setGreskaPoteza(null);
    try {
      let ishod: Provjera;
      if (serverski) {
        if (!idPokusaja) throw new Error('Pokušaj nije ispravan.');
        if (zahtjev.current?.odgovor !== izabranOdgovor) zahtjev.current = { odgovor: izabranOdgovor, id: noviUUID() };
        const odgovor = await mobilniApi(`/api/pokusaji-aktivnosti/${idPokusaja}/odgovori`, {
          method: 'POST', body: JSON.stringify({ idZahtjeva: zahtjev.current.id, idIzabranogOdgovora: izabranOdgovor }),
        });
        await provjeriHttpOdgovor(odgovor, 'Odgovor nije moguće provjeriti.');
        const potez: { tacno: boolean } = await odgovor.json();
        ishod = { tacan: potez.tacno, objasnjenje: null };
        zahtjev.current = null;
      } else {
        ishod = await apiPost<Provjera>(`/api/aktivnosti/${activityId}/pitanje/provjera`, { idIzabranogOdgovora: izabranOdgovor });
      }
      setRezultat(ishod);
      if (!ishod.tacan) setGreske(broj => broj + 1);
    } catch (uzrok) {
      setGreskaPoteza(uzrok instanceof Error ? uzrok.message : 'Provjera odgovora nije uspjela.');
    } finally {
      setProvjeraUToku(false);
    }
  };

  if (loading) return <LoadingState message="Učitavanje pitanja…" />;
  if (error) return <ErrorState title="Ne mogu učitati pitanje" message={error} onRetry={ucitaj} />;
  if (!pitanje || pitanje.odgovori.length === 0 || !sviSadrzajiUcitani) {
    return <EmptyState title="Nema pitanja za prikaz" message="Ova aktivnost trenutno nema pitanje ili odgovore." />;
  }

  const sadrzaj = sadrzaji[pitanje.idSadrzaja];
  const uri = punaPutanjaSlike(sadrzaj.putanjaSlike);
  const tekst = sadrzaj.tekst || (!uri ? `Sadržaj ${sadrzaj.id}` : null);
  const disabled = Boolean(rezultat?.tacan) || provjeraUToku;

  return (
    <PozadinaIgre><View style={[styles.screen, {
      paddingTop: insets.top + 8, paddingLeft: insets.left, paddingRight: insets.right,
    }]}>
      {serverski && <View style={styles.back}><NazadNaNivo disabled={provjeraUToku} /></View>}
      <ScrollView contentContainerStyle={[styles.container, { paddingBottom: insets.bottom + 14 }]}>
        <View style={styles.game}>
          <View style={[styles.question, { paddingVertical: uri ? 16 : 26 }]}>
            {tekst && <Text style={[styles.title, { fontSize: kompaktno ? 25 : 30 }]}>{tekst}</Text>}
            {uri && <Image source={{ uri }} resizeMode="contain"
              style={{ width: '100%', height: Math.min(260, Math.max(100, prostor * (kompaktno ? 0.21 : 0.26))) }}
              accessibilityLabel={sadrzaj.alternativniTekst ?? tekst ?? 'Pitanje'} />}
          </View>

          <View style={styles.answers}>
            {pitanje.odgovori.map(odgovor => {
              const odabran = izabranOdgovor === odgovor.id;
              return (
                <KarticaOdgovora
                  key={odgovor.id}
                  sadrzaj={sadrzaji[odgovor.idSadrzaja]}
                  odabran={odabran}
                  rezultat={odabran ? rezultat : null}
                  disabled={disabled}
                  visina={Math.max(visinaKartice, kompaktno ? 74 : Math.min(118, prostor * 0.12))}
                  izmjeri={h => setVisinaKartice(prethodna => Math.max(prethodna, h))}
                  onPress={() => {
                    if (disabled) return;
                    setIzabranOdgovor(odgovor.id);
                    setRezultat(null);
                    setGreskaPoteza(null);
                  }}
                />
              );
            })}
          </View>
          {!rezultat?.tacan && <View style={styles.submitArea}>
            <TouchableOpacity style={[styles.submit, izabranOdgovor === null && styles.submitDisabled]} onPress={() => void provjeriOdgovor()} disabled={izabranOdgovor === null || provjeraUToku}>
              <Text style={[styles.submitText, izabranOdgovor === null && styles.muted]}>{provjeraUToku ? 'Provjeravam…' : 'Potvrdi odgovor'}</Text>
            </TouchableOpacity>
          </View>}
          {greskaPoteza ? <Text style={styles.error} accessibilityRole="alert">{greskaPoteza}</Text> : null}
          {rezultat ? (
            <Text style={[styles.feedback, rezultat.tacan ? styles.correctText : styles.incorrectText]} accessibilityLiveRegion="polite">
              {rezultat.tacan ? 'Tačno!' : 'To nije tačan odgovor. Pokušaj ponovo.'}
              {rezultat.tacan && rezultat.objasnjenje ? ` ${rezultat.objasnjenje}` : ''}
            </Text>
          ) : null}
          {bodovi !== null ? <Text style={styles.note}>{rezultat?.tacan ? 'Osvojeni bodovi' : 'Trenutno moguće bodova'}: {bodovi} / {maksimum}</Text> : <Text style={styles.note}>Bodovi za ovu aktivnost nisu dostupni.</Text>}
          {porukaBodova ? <Text style={styles.note}>{porukaBodova}</Text> : null}
        </View>
      </ScrollView>
    </View></PozadinaIgre>
  );
}

const shadow = {
  shadowColor: '#246D69', shadowOffset: { width: 0, height: 5 },
  shadowOpacity: 0.16, shadowRadius: 6, elevation: 4,
};
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: 'transparent' },
  back: { alignSelf: 'flex-end', marginRight: 16 },
  container: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 16, paddingTop: 10 },
  game: { width: '100%', maxWidth: 600, gap: 12 },
  question: {
    ...shadow, paddingHorizontal: 16, gap: 10, marginBottom: 8, borderRadius: 30,
    backgroundColor: '#FFF4B6', borderBottomWidth: 6, borderBottomColor: '#EBCD78',
  },
  title: { fontFamily: 'Baloo2_700Bold', color: '#C33472', textAlign: 'center' },
  answers: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 14 },
  base: { ...shadow, width: '48%', paddingBottom: 5, borderRadius: 22, backgroundColor: '#57BAB6' },
  selectedBase: { backgroundColor: '#CB4982' },
  green: { backgroundColor: '#28945E' },
  red: { backgroundColor: '#D55054' },
  answer: {
    justifyContent: 'center', borderRadius: 22, borderWidth: 3,
    backgroundColor: '#DCFCF9', borderColor: '#EEFFFD',
  },
  selected: { backgroundColor: '#FFF0F7', borderColor: '#E75A96' },
  correct: { backgroundColor: '#C3F5CE', borderColor: '#28945E' },
  incorrect: { backgroundColor: '#FFDEDD', borderColor: '#D55054' },
  content: { alignItems: 'center', paddingHorizontal: 12, paddingVertical: 14, gap: 4 },
  answerImage: { width: '100%', height: 72 },
  answerText: { fontFamily: 'Baloo2_700Bold', fontSize: 24, textAlign: 'center', color: '#BD306D' },
  mark: { position: 'absolute', right: 6, top: 0, fontSize: 18, fontWeight: 'bold' },
  submitArea: { alignSelf: 'center', marginTop: 4 },
  submit: { paddingHorizontal: 30, paddingVertical: 8, borderRadius: 24, backgroundColor: '#C33472', borderBottomWidth: 4, borderBottomColor: '#982658' },
  submitDisabled: { backgroundColor: '#D4F4EF', borderBottomColor: '#83CFC6' },
  submitText: { color: '#FFFFFF', fontFamily: 'Baloo2_700Bold', fontSize: 18, textAlign: 'center' },
  muted: { color: '#456F70' },
  feedback: { fontFamily: 'Baloo2_700Bold', fontSize: 18, textAlign: 'center' },
  correctText: { color: '#16775E' },
  incorrectText: { color: '#A94040' },
  error: { marginTop: 14, color: '#A94040', fontFamily: 'Baloo2_700Bold', fontSize: 16, textAlign: 'center' },
  note: { marginTop: 4, color: '#305F59', fontFamily: 'Baloo2_400Regular', fontSize: 13, textAlign: 'center' },
});
