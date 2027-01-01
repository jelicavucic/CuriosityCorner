import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { pokusajiApi, type OdabranaAktivnost, type PokusajNivoa } from '../api/pokusaji';
import { mobilniApi, provjeriOdgovor } from '../mobilni-api';
import { PozadinaIgre } from '../components/pozadina-igre';

type Aktivnost = { id: number; idTipa: number; uputstvo: string | null };
type Tip = { id: number; oznaka: string };

function StatistikaKartica({ ikona, naziv, vrijednost, style }: { ikona: string; naziv: string; vrijednost: string; style: ViewStyle }) {
  return <View style={[styles.statCard, style]}>
    <Text style={styles.statIcon}>{ikona}</Text>
    <Text style={styles.statLabel}>{naziv}</Text>
    <Text style={styles.statValue}>{vrijednost}</Text>
  </View>;
}

export default function TokNivoa() {
  const router = useRouter();
  const params = useLocalSearchParams<{ idPokusaja?: string; naziv?: string }>();
  const id = Number(params.idPokusaja);
  const [pokusaj, setPokusaj] = useState<PokusajNivoa | null>(null);
  const [izbor, setIzbor] = useState<OdabranaAktivnost[]>([]);
  const [aktivnosti, setAktivnosti] = useState<Aktivnost[]>([]);
  const [tipovi, setTipovi] = useState<Tip[]>([]);
  const [greska, setGreska] = useState('');
  const [ucitava, setUcitava] = useState(true);
  const [radi, setRadi] = useState(false);
  const uToku = useRef(false);
  const posljednjaOtvorena = useRef<number | null>(null);
  const automatskiZavrsava = useRef(false);

  const osvjezi = useCallback(async () => {
    if (!Number.isSafeInteger(id) || id <= 0) { setGreska('Nivo nije moguće otvoriti.'); setUcitava(false); return; }
    setUcitava(true);
    setGreska('');
    try {
      const [stanje, odabrane, tipoviOdgovor] = await Promise.all([
        pokusajiApi.dohvati(id), pokusajiApi.odabrane(id), mobilniApi('/api/tipovi-aktivnosti', { method: 'GET' }),
      ]);
      await provjeriOdgovor(tipoviOdgovor, 'Tipove aktivnosti nije moguće učitati.');
      const listaOdgovor = await mobilniApi(`/api/nivoi/${stanje.idNivoa}/aktivnosti`, { method: 'GET' });
      await provjeriOdgovor(listaOdgovor, 'Aktivnosti nije moguće učitati.');
      const [lista, tipoviPodaci] = await Promise.all([listaOdgovor.json(), tipoviOdgovor.json()]);
      setPokusaj(stanje); setIzbor(odabrane); setAktivnosti(lista); setTipovi(tipoviPodaci);
    } catch (e) { setGreska(e instanceof Error ? e.message : 'Nivo nije moguće učitati.'); }
    finally { setUcitava(false); }
  }, [id]);

  useFocusEffect(useCallback(() => { void osvjezi(); }, [osvjezi]));

  const zavrseni = new Set(pokusaj?.aktivnosti.filter(a => a.status === 'ZAVRSEN').map(a => a.idAktivnosti) ?? []);
  const sljedeca = izbor.find(a => !zavrseni.has(a.idAktivnosti));
  const procenatBodova = pokusaj && pokusaj.maksimalniBodovi > 0
    ? Math.max(0, Math.min(100, Math.round((pokusaj.osvojeniBodovi / pokusaj.maksimalniBodovi) * 100)))
    : 0;
  const pokreni = async () => {
    if (!sljedeca || uToku.current) return;
    const aktivnost = aktivnosti.find(a => a.id === sljedeca.idAktivnosti);
    const tip = tipovi.find(t => t.id === aktivnost?.idTipa)?.oznaka.toLowerCase();
    if (!aktivnost || !['memorija', 'osmosmjerka', 'pitanje', 'spajanje', 'razvrstavanje'].includes(tip ?? '')) { setGreska('Ova aktivnost još nije povezana s nivoom.'); return; }
    uToku.current = true; setRadi(true); setGreska('');
    try {
      const novi = await pokusajiApi.zapocniAktivnost(id, aktivnost.id);
      const parametri = { id: String(aktivnost.id), uputstvo: aktivnost.uputstvo ?? '',
        bodovi: String(sljedeca.maksimalniBodovi), idPokusajaAktivnosti: String(novi.id) };
      posljednjaOtvorena.current = aktivnost.id;
      if (tip === 'memorija') router.push({ pathname: '/memorija', params: parametri });
      else if (tip === 'pitanje') router.push({ pathname: '/pitanje/[id]', params: parametri });
      else if (tip === 'spajanje') router.push({ pathname: '/spajanje/[id]', params: parametri });
      else if (tip === 'razvrstavanje') router.push({ pathname: '/razvrstavanje/[id]', params: parametri });
      else router.push({ pathname: '/osmosmjerka', params: parametri });
    } catch (e) { setGreska(e instanceof Error ? e.message : 'Aktivnost nije moguće otvoriti.'); }
    finally { uToku.current = false; setRadi(false); }
  };

  const preskociISljedecom = async () => {
    if (!sljedeca || uToku.current) return;
    const trenutni = pokusaj?.aktivnosti.find(a => a.idAktivnosti === sljedeca.idAktivnosti && a.status === 'U_TOKU');
    uToku.current = true; setRadi(true); setGreska('');
    try {
      if (trenutni) await pokusajiApi.preskociAktivnost(trenutni.id);
      posljednjaOtvorena.current = null;
      await osvjezi();
    } catch (e) { setGreska(e instanceof Error ? e.message : 'Aktivnost nije moguće preskočiti.'); }
    finally { uToku.current = false; setRadi(false); }
  };

  useEffect(() => {
    if (!ucitava && !greska && pokusaj?.status === 'U_TOKU' && sljedeca && posljednjaOtvorena.current === null) {
      void pokreni();
    }
  });

  const zatvori = async (prekid: boolean) => {
    if (uToku.current) return;
    uToku.current = true; setRadi(true); setGreska('');
    try {
      const odgovor = prekid ? await pokusajiApi.prekini(id) : await pokusajiApi.zavrsi(id);
      setPokusaj(odgovor);
    } catch (e) { setGreska(e instanceof Error ? e.message : 'Nivo nije moguće zatvoriti.'); }
    finally { uToku.current = false; setRadi(false); }
  };

  // Kada su sve odabrane aktivnosti završene, nivo se završava bez dodatnog klika.
  // Ako dijete ranije pritisne "Izađi iz nivoa", ostaje postojeći tok prekida i
  // prikazuje se isti ekran sa dotad osvojenim bodovima.
  useEffect(() => {
    if (ucitava || !!greska || !pokusaj || pokusaj.status !== 'U_TOKU' || izbor.length === 0) return;
    if (zavrseni.size !== izbor.length || automatskiZavrsava.current) return;
    automatskiZavrsava.current = true;
    void zatvori(false);
  }, [ucitava, greska, pokusaj, izbor.length, zavrseni.size]);

  if (ucitava) return <PozadinaIgre><View style={styles.center}><ActivityIndicator color="#238a7b" /><Text style={styles.text}>Učitavamo nivo...</Text></View></PozadinaIgre>;
  return <PozadinaIgre><ScrollView contentContainerStyle={styles.page}>
    <Text style={styles.title}>{params.naziv || 'Nivo'}</Text>
    {pokusaj ? <>
      {pokusaj.status === 'U_TOKU' ? <>
        <View style={styles.statsRow}>
          <StatistikaKartica ikona="🎯" naziv="Završene aktivnosti" vrijednost={`${zavrseni.size} / ${izbor.length}`} style={styles.activityStat} />
          <StatistikaKartica ikona="⭐" naziv="Bodovi" vrijednost={`${pokusaj.osvojeniBodovi} / ${pokusaj.maksimalniBodovi}`} style={styles.pointsStat} />
        </View>
      </> : <View style={[styles.resultCard, pokusaj.status === 'ZAVRSEN' ? styles.resultCardDone : styles.resultCardSaved]}>
        <View style={styles.resultBadge}><Text style={styles.resultBadgeText}>{pokusaj.status === 'ZAVRSEN' ? 'NIVO ZAVRŠEN' : 'REZULTAT SAČUVAN'}</Text></View>
        <Text style={styles.resultIcon}>{pokusaj.status === 'ZAVRSEN' ? '🏆' : '🌱'}</Text>
        <Text style={styles.resultTitle}>{pokusaj.status === 'ZAVRSEN' ? 'Bravo! Nivo je završen!' : 'Nivo nije završen'}</Text>
        {pokusaj.status === 'PREKINUT' ? <Text style={styles.resultHint}>Možeš pokušati ponovo!</Text> : null}
        <Text style={styles.resultLabel}>Osvojeni bodovi</Text>
        <Text style={styles.resultPoints}>{pokusaj.osvojeniBodovi} / {pokusaj.maksimalniBodovi}</Text>
        <View style={styles.resultProgressTrack}><View style={[styles.resultProgressFill, { width: `${procenatBodova}%` }]} /></View>
        <Text style={styles.resultPercent}>{procenatBodova}% ostvarenog nivoa</Text>
        <Text style={styles.resultHint}>Završene aktivnosti: {zavrseni.size} / {izbor.length}</Text>
      </View>}
      {pokusaj.status === 'U_TOKU' ? <>
        {izbor.length === 0 ? <Text style={styles.text}>Za ovaj pokušaj nema sačuvanih aktivnosti.</Text> : sljedeca ? <>
          <Pressable disabled={radi || !!greska} onPress={() => void pokreni()} style={styles.button}><Text style={styles.buttonText}>{zavrseni.size === 0 ? 'Započni' : 'Nastavi'}</Text></Pressable>
          <Pressable disabled={radi || !!greska} onPress={() => void preskociISljedecom()} style={[styles.secondaryButton, styles.skipButton]}><Text style={styles.buttonText}>Preskoči</Text></Pressable>
        </> :
          <Pressable disabled={radi || !!greska} onPress={() => void zatvori(false)} style={styles.button}><Text style={styles.buttonText}>Završi nivo</Text></Pressable>}
        <Pressable disabled={radi || !!greska} onPress={() => void zatvori(true)} style={[styles.secondaryButton, styles.backButton]}><Text style={styles.buttonText}>Nazad na nivoe</Text></Pressable>
      </> : <Pressable onPress={() => router.back()} style={[styles.button, styles.backButton]}><Text style={styles.buttonText}>Nazad na nivoe</Text></Pressable>}
    </> : null}
    {greska ? <><Text style={styles.text}>{greska}</Text><Pressable onPress={() => void osvjezi()} style={styles.button}><Text style={styles.buttonText}>Pokušaj ponovo</Text></Pressable></> : null}
  </ScrollView></PozadinaIgre>;
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  page: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 18 },
  title: { fontFamily: 'Baloo2_700Bold', fontSize: 28, color: '#285F56', backgroundColor: '#F2F58C', borderColor: '#EBAE75', borderWidth: 2, borderRadius: 32, padding: 12, textAlign: 'center', width: '100%', maxWidth: 440, textShadowColor: 'rgba(128,87,90,0.28)', textShadowOffset: { width: 1, height: 1 }, textShadowRadius: 1 },
  text: { fontFamily: 'Baloo2_400Regular', fontSize: 18, color: '#285F56', textAlign: 'center' },
  statsRow: { width: '100%', maxWidth: 440, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10 },
  statCard: { flexGrow: 1, flexBasis: 150, minHeight: 112, maxWidth: 210, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12, paddingVertical: 10, borderRadius: 22, borderWidth: 2 },
  activityStat: { backgroundColor: '#E5F5E7', borderColor: '#8FCB9D' },
  pointsStat: { backgroundColor: '#E5F5E7', borderColor: '#8FCB9D' },
  statIcon: { fontSize: 25, lineHeight: 30 },
  statLabel: { marginTop: 2, fontFamily: 'Baloo2_700Bold', fontSize: 14, color: '#285F56', textAlign: 'center' },
  statValue: { marginTop: 1, fontFamily: 'Baloo2_700Bold', fontSize: 22, color: '#285F56', textAlign: 'center' },
  resultCard: { width: '100%', maxWidth: 400, alignItems: 'center', padding: 22, borderRadius: 30, borderWidth: 2 },
  resultCardDone: { borderColor: '#EBAE75', backgroundColor: '#F9FFF6' },
  resultCardSaved: { borderColor: '#EBAE75', backgroundColor: '#F9FFF6' },
  resultBadge: { borderRadius: 16, paddingHorizontal: 12, paddingVertical: 5, backgroundColor: '#FFF2CC', borderWidth: 1, borderColor: '#EBAE75', marginBottom: 8 },
  resultBadgeText: { fontFamily: 'Baloo2_700Bold', fontSize: 12, color: '#80575A', letterSpacing: 0.4 },
  resultIcon: { fontSize: 42, textAlign: 'center' },
  resultTitle: { fontFamily: 'Baloo2_700Bold', fontSize: 23, color: '#285F56', textAlign: 'center' },
  resultLabel: { fontFamily: 'Baloo2_400Regular', fontSize: 16, color: '#476D65', marginTop: 14 },
  resultPoints: { fontFamily: 'Baloo2_700Bold', fontSize: 32, color: '#285F56' },
  resultProgressTrack: { width: '86%', height: 12, marginTop: 8, borderRadius: 8, backgroundColor: '#FFFFFF', overflow: 'hidden', borderWidth: 1, borderColor: '#C9DCCF' },
  resultProgressFill: { height: '100%', borderRadius: 8, backgroundColor: '#8FCB9D' },
  resultPercent: { marginTop: 5, fontFamily: 'Baloo2_700Bold', fontSize: 14, color: '#476D65' },
  resultHint: { fontFamily: 'Baloo2_400Regular', fontSize: 15, color: '#476D65', textAlign: 'center' },
  button: { backgroundColor: '#F2F58C', borderColor: '#EBAE75', borderWidth: 2, borderRadius: 32, paddingHorizontal: 24, paddingVertical: 12, minWidth: 200, alignItems: 'center' },
  secondaryButton: { backgroundColor: '#F5FCF7', borderColor: '#8FC3AC', borderWidth: 2, borderRadius: 32, paddingHorizontal: 24, paddingVertical: 12, minWidth: 200, alignItems: 'center' },
  skipButton: { backgroundColor: '#FFDAD0', borderColor: '#F27C8D' },
  backButton: { backgroundColor: '#C2EFEC', borderColor: '#70AFBD' },
  buttonText: { fontFamily: 'Baloo2_700Bold', fontSize: 18, color: '#285F56', textAlign: 'center' },
});
