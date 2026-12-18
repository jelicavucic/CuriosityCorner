import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ApiError, apiGet, apiPost } from '@/api/client';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/async-state';
import { procitajMaksimum, useSacuvajProbniRezultat } from '@/lib/probni-bodovi';
import { noviUUID } from '@/api/igre-api';
import { mobilniApi, provjeriOdgovor as provjeriHttpOdgovor } from '@/mobilni-api';
import { PozadinaIgre } from '@/components/pozadina-igre';
import { NazadNaNivo } from '@/components/nazad-na-nivo';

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

export default function PitanjeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const kompaktno = height - insets.top - insets.bottom < 700;
  const params = useLocalSearchParams<{ id?: string | string[]; bodovi?: string | string[]; idPokusajaAktivnosti?: string }>();
  const idPokusaja = params.idPokusajaAktivnosti;
  const serverski = idPokusaja !== undefined;
  const zahtjev = useRef<{ odgovor: number; id: string } | null>(null);
  const rawId = Array.isArray(params.id) ? params.id[0] : params.id;
  const activityId = Number(rawId);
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

  const prikaziSadrzaj = (id: number, vrsta: 'pitanje' | 'odgovor') => {
    const sadrzaj = sadrzaji[id];
    const imageUri = punaPutanjaSlike(sadrzaj?.putanjaSlike ?? null);
    return (
      <>
        {imageUri ? (
          <Image
            source={{ uri: imageUri }}
            style={vrsta === 'pitanje' ? [styles.questionImage, kompaktno && styles.questionImageCompact] : styles.answerImage}
            resizeMode="contain"
            accessibilityLabel={sadrzaj?.alternativniTekst ?? sadrzaj?.tekst ?? 'Sadržaj'}
          />
        ) : null}
        {sadrzaj?.tekst ? <Text style={styles.contentText}>{sadrzaj.tekst}</Text> : null}
        {!imageUri && !sadrzaj?.tekst ? <Text style={styles.contentText}>Sadržaj {id}</Text> : null}
      </>
    );
  };

  return (
    <PozadinaIgre><ScrollView contentContainerStyle={[styles.container, { paddingTop: Math.max(insets.top + 10, 24), paddingBottom: Math.max(insets.bottom + 20, 24) }]}>
      {serverski ? <NazadNaNivo disabled={provjeraUToku} /> : null}
      <View style={styles.card}>
        <Text style={styles.eyebrow}>PITANJE</Text>
        <View style={styles.questionContent}>{prikaziSadrzaj(pitanje.idSadrzaja, 'pitanje')}</View>

        <Text style={styles.instruction}>Izaberi jedan odgovor:</Text>
        <View style={styles.answers}>
          {pitanje.odgovori.map((odgovor, index) => {
            const odabran = izabranOdgovor === odgovor.id;
            const tacanOdgovor = rezultat?.tacan && odabran;
            const netacanOdgovor = rezultat && !rezultat.tacan && odabran;
            return (
              <TouchableOpacity
                key={odgovor.id}
                style={[
                  styles.answer,
                  odabran && styles.answerSelected,
                  tacanOdgovor && styles.answerCorrect,
                  netacanOdgovor && styles.answerIncorrect,
                ]}
                onPress={() => {
                  if (rezultat?.tacan || provjeraUToku) return;
                  setIzabranOdgovor(odgovor.id);
                  setRezultat(null);
                  setGreskaPoteza(null);
                }}
                disabled={Boolean(rezultat?.tacan) || provjeraUToku}
                accessibilityRole="radio"
                accessibilityState={{ selected: odabran, disabled: Boolean(rezultat?.tacan) || provjeraUToku }}
              >
                <Text style={styles.answerIndex}>{String.fromCharCode(65 + index)}</Text>
                <View style={styles.answerContent}>{prikaziSadrzaj(odgovor.idSadrzaja, 'odgovor')}</View>
                <Text style={styles.resultMark}>{tacanOdgovor ? '✓' : netacanOdgovor ? '×' : ''}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={styles.submitArea}>
          <TouchableOpacity style={[styles.submit, (izabranOdgovor === null || !!rezultat?.tacan) && styles.submitHidden]} onPress={() => void provjeriOdgovor()} disabled={izabranOdgovor === null || !!rezultat?.tacan || provjeraUToku}>
            <Text style={styles.submitText}>{provjeraUToku ? 'Provjeravam…' : 'Potvrdi odgovor'}</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.feedbackArea}>
        {greskaPoteza ? <Text style={styles.error} accessibilityRole="alert">{greskaPoteza}</Text> : null}
        {rezultat ? (
          <Text style={[styles.feedback, rezultat.tacan ? styles.correctText : styles.incorrectText]} accessibilityLiveRegion="polite">
            {rezultat.tacan ? 'Tačno!' : 'To nije tačan odgovor. Pokušaj ponovo.'}
            {rezultat.tacan && rezultat.objasnjenje ? ` ${rezultat.objasnjenje}` : ''}
          </Text>
        ) : null}
        </View>
        {bodovi !== null ? <Text style={styles.note}>{rezultat?.tacan ? 'Osvojeni bodovi' : 'Trenutno moguće bodova'}: {bodovi} / {maksimum}</Text> : <Text style={styles.note}>Bodovi za ovu aktivnost nisu dostupni.</Text>}
        {porukaBodova ? <Text style={styles.note}>{porukaBodova}</Text> : null}
      </View>
    </ScrollView></PozadinaIgre>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, alignItems: 'center', justifyContent: 'flex-start', paddingHorizontal: 20 },
  card: { width: '100%', maxWidth: 680, padding: 18, borderWidth: 3, borderColor: '#EBAE75', borderRadius: 28, backgroundColor: '#F2F58C' },
  eyebrow: { color: '#285F56', fontFamily: 'Baloo2_700Bold', fontSize: 20, letterSpacing: 1, textAlign: 'center' },
  questionContent: { minHeight: 78, alignItems: 'center', justifyContent: 'center', marginTop: 8, padding: 10, borderRadius: 18, backgroundColor: '#FFFFFF' },
  instruction: { marginTop: 10, marginBottom: 6, color: '#244D43', fontFamily: 'Baloo2_700Bold', fontSize: 17 },
  answers: { gap: 8 },
  answer: { minHeight: 58, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 10, paddingVertical: 6, borderWidth: 2, borderColor: '#D8CFA4', borderRadius: 16, backgroundColor: '#FFFFFF' },
  answerSelected: { borderColor: '#7048E8', backgroundColor: '#F1ECFF' },
  answerCorrect: { borderColor: '#21845F', backgroundColor: '#D8F5E8' },
  answerIncorrect: { borderColor: '#C04B4B', backgroundColor: '#FFE8E5' },
  answerIndex: { width: 30, color: '#55756B', fontFamily: 'Baloo2_700Bold', fontSize: 18, textAlign: 'center' },
  answerContent: { flex: 1, minHeight: 36, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 6 },
  questionImage: { width: 120, height: 80 },
  questionImageCompact: { width: 90, height: 58 },
  answerImage: { width: 48, height: 40 },
  contentText: { flexShrink: 1, color: '#193D34', fontFamily: 'Baloo2_700Bold', fontSize: 18, textAlign: 'center' },
  resultMark: { width: 28, textAlign: 'center', color: '#244D43', fontSize: 24, fontWeight: 'bold' },
  submitArea: { marginTop: 8 },
  submit: { padding: 10, borderRadius: 18, backgroundColor: '#F27C8D' },
  submitHidden: { opacity: 0 },
  submitText: { color: '#FFFFFF', fontFamily: 'Baloo2_700Bold', fontSize: 18, textAlign: 'center' },
  feedbackArea: { minHeight: 42, justifyContent: 'center' },
  feedback: { fontFamily: 'Baloo2_700Bold', fontSize: 18, textAlign: 'center' },
  correctText: { color: '#16775E' },
  incorrectText: { color: '#A94040' },
  error: { marginTop: 14, color: '#A94040', fontFamily: 'Baloo2_700Bold', fontSize: 16, textAlign: 'center' },
  note: { marginTop: 4, color: '#55756B', fontFamily: 'Baloo2_400Regular', fontSize: 13, textAlign: 'center' },
});
