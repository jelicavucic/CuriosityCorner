import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import { ApiError, apiGet, apiPost } from '@/api/client';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/async-state';
import { procitajMaksimum, useSacuvajProbniRezultat } from '@/lib/probni-bodovi';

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
  const params = useLocalSearchParams<{ id?: string | string[]; bodovi?: string | string[] }>();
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
  const porukaBodova = useSacuvajProbniRezultat('pitanje', activityId, bodovi, Boolean(rezultat?.tacan));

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
      setGreske(0);
      setGreskaPoteza(null);
    } catch (uzrok) {
      setError(uzrok instanceof Error ? uzrok.message : 'Učitavanje pitanja nije uspjelo.');
    } finally {
      setLoading(false);
    }
  }, [activityId, validId]);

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
      const ishod = await apiPost<Provjera>(`/api/aktivnosti/${activityId}/pitanje/provjera`, {
        idIzabranogOdgovora: izabranOdgovor,
      });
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

  const prikaziSadrzaj = (id: number) => {
    const sadrzaj = sadrzaji[id];
    const imageUri = punaPutanjaSlike(sadrzaj?.putanjaSlike ?? null);
    return (
      <>
        {imageUri ? (
          <Image
            source={{ uri: imageUri }}
            style={styles.contentImage}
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
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.card}>
        <Text style={styles.eyebrow}>PITANJE</Text>
        <View style={styles.questionContent}>{prikaziSadrzaj(pitanje.idSadrzaja)}</View>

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
                <View style={styles.answerContent}>{prikaziSadrzaj(odgovor.idSadrzaja)}</View>
                {tacanOdgovor ? <Text style={styles.resultMark}>✓</Text> : null}
                {netacanOdgovor ? <Text style={styles.resultMark}>×</Text> : null}
              </TouchableOpacity>
            );
          })}
        </View>

        {izabranOdgovor !== null && !rezultat?.tacan ? (
          <TouchableOpacity style={styles.submit} onPress={() => void provjeriOdgovor()} disabled={provjeraUToku}>
            <Text style={styles.submitText}>{provjeraUToku ? 'Provjeravam…' : 'Potvrdi odgovor'}</Text>
          </TouchableOpacity>
        ) : null}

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
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 20, backgroundColor: '#9ADFCD' },
  card: { width: '100%', maxWidth: 680, padding: 24, borderWidth: 4, borderColor: '#FCD0C5', borderRadius: 24, backgroundColor: '#F2F58C' },
  eyebrow: { color: '#55756B', fontFamily: 'Baloo2_700Bold', fontSize: 15, letterSpacing: 2, textAlign: 'center' },
  questionContent: { minHeight: 150, alignItems: 'center', justifyContent: 'center', marginTop: 12, padding: 16, borderRadius: 18, backgroundColor: '#FFFFFF' },
  instruction: { marginTop: 20, marginBottom: 10, color: '#244D43', fontFamily: 'Baloo2_700Bold', fontSize: 19 },
  answers: { gap: 10 },
  answer: { minHeight: 76, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderWidth: 2, borderColor: '#D8CFA4', borderRadius: 16, backgroundColor: '#FFFFFF' },
  answerSelected: { borderColor: '#7048E8', backgroundColor: '#F1ECFF' },
  answerCorrect: { borderColor: '#21845F', backgroundColor: '#D8F5E8' },
  answerIncorrect: { borderColor: '#C04B4B', backgroundColor: '#FFE8E5' },
  answerIndex: { width: 30, color: '#55756B', fontFamily: 'Baloo2_700Bold', fontSize: 18, textAlign: 'center' },
  answerContent: { flex: 1, minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  contentImage: { width: 180, height: 128 },
  contentText: { color: '#193D34', fontFamily: 'Baloo2_700Bold', fontSize: 19, textAlign: 'center' },
  resultMark: { color: '#244D43', fontSize: 24, fontWeight: 'bold' },
  submit: { marginTop: 18, padding: 14, borderRadius: 18, backgroundColor: '#F27C8D' },
  submitText: { color: '#FFFFFF', fontFamily: 'Baloo2_700Bold', fontSize: 18, textAlign: 'center' },
  feedback: { marginTop: 16, fontFamily: 'Baloo2_700Bold', fontSize: 18, textAlign: 'center' },
  correctText: { color: '#16775E' },
  incorrectText: { color: '#A94040' },
  error: { marginTop: 14, color: '#A94040', fontFamily: 'Baloo2_700Bold', fontSize: 16, textAlign: 'center' },
  note: { marginTop: 16, color: '#55756B', fontFamily: 'Baloo2_400Regular', fontSize: 13, textAlign: 'center' },
});
