import { Text } from '@/tekst';
import { usePismo } from '@/pismo';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator, Image, ImageBackground, ScrollView, StyleSheet, TouchableOpacity,
  useWindowDimensions, View,
} from 'react-native';

import { adresaFajla, ApiGreska, izaberiApi, noviUUID, type PotvrdjenoSlovo, type SlaganjeSlova } from '@/api/igre-api';
import { NavigacijaIgre } from '@/components/igre/navigacija-igre';

/** Pločice koje su već iskorištene za potvrđena slova (isti znak = prva slobodna pločica s tim znakom). */
function iskoristenePlocice(ponudjena: string[], potvrdjena: PotvrdjenoSlovo[]): Set<number> {
  const iskoristene = new Set<number>();
  for (const slovo of potvrdjena) {
    const indeks = ponudjena.findIndex((znak, k) => znak === slovo.znak && !iskoristene.has(k));
    if (indeks >= 0) iskoristene.add(indeks);
  }
  return iskoristene;
}

export default function SlaganjeSlovaScreen() {
  const { idPokusajaAktivnosti, probno } = useLocalSearchParams<{ idPokusajaAktivnosti?: string; probno?: string }>();
  const { pismo, t } = usePismo();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const jeProbno = probno === '1';
  const idPokusaja = Number(idPokusajaAktivnosti ?? 0);
  const prethodniId = useRef(idPokusaja);
  const api = useMemo(() => izaberiApi(jeProbno, pismo), [jeProbno, pismo]);

  const [igra, setIgra] = useState<SlaganjeSlova>();
  const [potvrdjena, setPotvrdjena] = useState<PotvrdjenoSlovo[]>([]);
  const [bodovi, setBodovi] = useState(0);
  const [zavrseno, setZavrseno] = useState(false);
  const [ucitavanje, setUcitavanje] = useState(true);
  const [greska, setGreska] = useState<string>();
  const [pokusaj, setPokusaj] = useState(0);
  const [odabrana, setOdabrana] = useState<number | null>(null);
  const [pogresna, setPogresna] = useState<number | null>(null);
  const [saljem, setSaljem] = useState(false);
  const zauzeto = useRef(false);
  const odmjerenje = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(odmjerenje.current), []);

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
      setIgra(undefined);
      setOdabrana(null);
    }
    setGreska(undefined);
    api.slaganjeSlova(idPokusaja)
      .then((podaci) => {
        if (otkazano) return;
        setIgra(podaci);
        setPotvrdjena(podaci.potvrdjenaSlova);
        setZavrseno(podaci.potvrdjenaSlova.length >= podaci.brojSlova);
      })
      .catch((e) => {
        if (otkazano) return;
        setIgra(undefined);
        setGreska(e instanceof Error ? e.message : 'Učitavanje nije uspjelo.');
      })
      .finally(() => { if (!otkazano) setUcitavanje(false); });
    return () => { otkazano = true; };
  }, [api, idPokusaja, jeProbno, pokusaj]);

  const popunjene = useMemo(() => new Map(potvrdjena.map((s) => [s.pozicija, s.znak])), [potvrdjena]);
  const iskoristene = useMemo(
    () => (igra ? iskoristenePlocice(igra.ponudjenaSlova, potvrdjena) : new Set<number>()), [igra, potvrdjena]);
  const prvaPrazna = useMemo(() => {
    if (!igra) return null;
    for (let i = 0; i < igra.brojSlova; i++) if (!popunjene.has(i)) return i;
    return null;
  }, [igra, popunjene]);
  const aktivna = odabrana !== null && !popunjene.has(odabrana) ? odabrana : prvaPrazna;

  const izaberiPlocicu = useCallback(async (indeks: number) => {
    if (!igra || zauzeto.current || zavrseno || aktivna === null) return;
    zauzeto.current = true;
    setSaljem(true);
    setGreska(undefined);
    try {
      const odgovor = await api.posaljiSlovo(idPokusaja, aktivna, igra.ponudjenaSlova[indeks], noviUUID());
      setPotvrdjena(odgovor.potvrdjenaSlova);
      setBodovi(odgovor.osvojeniBodovi);
      if (odgovor.tacno) {
        setOdabrana(null);
      } else {
        setPogresna(indeks);
        clearTimeout(odmjerenje.current);
        odmjerenje.current = setTimeout(() => setPogresna(null), 700);
      }
      if (odgovor.zavrsena) setZavrseno(true);
    } catch (e) {
      setGreska(e instanceof ApiGreska && e.status === 409 ? 'Ova aktivnost je već završena.' :
        e instanceof Error ? e.message : 'Slanje nije uspjelo.');
    } finally {
      zauzeto.current = false;
      setSaljem(false);
    }
  }, [api, idPokusaja, igra, zavrseno, aktivna]);

  // Redovi po riječima; veličina polja se prilagođava najdužoj riječi.
  const redovi = useMemo(() => {
    if (!igra) return [];
    let pocetak = 0;
    return igra.duzineRijeci.map((duzina) => {
      const pozicije = Array.from({ length: duzina }, (_, k) => pocetak + k);
      pocetak += duzina;
      return pozicije;
    });
  }, [igra]);
  const najduza = Math.max(1, ...(igra?.duzineRijeci ?? [1]));
  const velicinaPolja = Math.max(34, Math.min(58, Math.floor((width - 48) / najduza) - 8));
  const slika = adresaFajla(igra?.putanjaSlike ?? null);

  return (
    <ImageBackground source={require('../../assets/images/pozadinaABC.png')} resizeMode="cover" style={styles.background}>
      <NavigacijaIgre disabled={saljem} />
      <ScrollView contentContainerStyle={styles.sadrzaj}>
        <Text accessibilityRole="header" style={styles.naslov}>{t('Složi riječ')}</Text>
        {jeProbno && <Text style={styles.probno}>{t('Probni podaci')}</Text>}

        {ucitavanje && !igra ? (
          <ActivityIndicator accessibilityLabel={t('Učitavanje')} size="large" color="#472c50" style={styles.razmak} />
        ) : !igra ? (
          <View style={styles.poruka}>
            <Text style={styles.tekst}>{t(greska ?? 'Igra trenutno nije dostupna.')}</Text>
            <TouchableOpacity accessibilityRole="button" onPress={() => setPokusaj((n) => n + 1)}>
              <Text style={styles.akcija}>{t('Pokušaj ponovo')}</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            {slika && <Image source={{ uri: slika }} style={styles.slika} resizeMode="contain"
              accessibilityLabel={t('Slika uz riječ')} />}
            <Text style={styles.bodovi} accessibilityLiveRegion="polite">{t('Bodovi: ')}{bodovi}</Text>

            <View style={styles.polja}>
              {redovi.map((pozicije, red) => (
                <View key={red} style={styles.redPolja}>
                  {pozicije.map((pozicija) => {
                    const znak = popunjene.get(pozicija);
                    const jeAktivno = pozicija === aktivna && !zavrseno;
                    return (
                      <TouchableOpacity key={pozicija} disabled={ucitavanje || znak !== undefined || zavrseno}
                        accessibilityRole="button"
                        accessibilityLabel={znak ? `${t('Polje')} ${pozicija + 1}: ${znak}` : `${t('Prazno polje')} ${pozicija + 1}`}
                        onPress={() => setOdabrana(pozicija)}
                        style={[styles.polje, { width: velicinaPolja, height: velicinaPolja + 6 },
                          znak !== undefined && styles.poljePuno, jeAktivno && styles.poljeAktivno]}>
                        <Text style={[styles.slovoPolja, { fontSize: velicinaPolja * 0.6 }]}>{znak ?? ''}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              ))}
            </View>

            {greska && (
              <View style={styles.poruka} accessibilityRole="alert">
                <Text style={styles.tekst}>{t(greska)}</Text>
              </View>
            )}

            <View style={styles.plocice}>
              {igra.ponudjenaSlova.map((znak, indeks) => {
                const iskoristena = iskoristene.has(indeks);
                return (
                  <TouchableOpacity key={indeks} disabled={ucitavanje || iskoristena || saljem || zavrseno}
                    accessibilityRole="button" accessibilityLabel={`${t('Slovo')} ${znak}`}
                    accessibilityState={{ disabled: iskoristena }}
                    onPress={() => void izaberiPlocicu(indeks)}
                    style={[styles.plocica, iskoristena && styles.plocicaIskoristena,
                      pogresna === indeks && styles.plocicaPogresna]}>
                    <Text style={styles.slovoPlocice}>{znak}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </>
        )}
      </ScrollView>

      {zavrseno && (
        <View style={styles.zastor} accessibilityViewIsModal>
          <View style={styles.cestitka}>
            <Text style={styles.cestitkaNaslov}>{t('Bravo!')}</Text>
            <Text style={styles.tekst}>{t('Složio si riječ i osvojio ')}{bodovi}{t(' bodova.')}</Text>
            <TouchableOpacity accessibilityRole="button" style={styles.dugme}
              onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}>
              <Text style={styles.dugmeTekst}>{t('Nastavi')}</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  background: { flex: 1, width: '100%', height: '100%' },
  sadrzaj: { alignItems: 'center', paddingBottom: 48, paddingHorizontal: 16 },
  naslov: {
    marginTop: 150, paddingVertical: 5, width: 300, maxWidth: '100%', textAlign: 'center', lineHeight: 48, borderRadius: 40, borderWidth: 2,
    borderColor: '#f48794', backgroundColor: '#F2F58C', color: '#93f4a5', fontSize: 34,
    fontFamily: 'Baloo2_700Bold', textShadowColor: '#08311a', textShadowOffset: { width: 2, height: 1 },
    textShadowRadius: 3,
  },
  probno: { lineHeight: 20, marginTop: 8, color: '#472c50', fontFamily: 'Baloo2_400Regular', fontSize: 14 },
  razmak: { marginTop: 60 },
  slika: { width: 180, height: 180, marginTop: 24, borderRadius: 20, backgroundColor: '#F2F58C' },
  bodovi: { lineHeight: 32, marginTop: 16, color: '#472c50', fontFamily: 'Baloo2_700Bold', fontSize: 22 },
  polja: { marginTop: 20, alignItems: 'center', gap: 14 },
  redPolja: { flexDirection: 'row', gap: 8, justifyContent: 'center' },
  polje: {
    borderRadius: 14, borderWidth: 3, borderColor: '#f48794', backgroundColor: '#ffffffcc',
    alignItems: 'center', justifyContent: 'center',
  },
  poljeAktivno: { borderColor: '#33d3b3', backgroundColor: '#fff' },
  poljePuno: { backgroundColor: '#F2F58C', borderColor: '#93f4a5' },
  slovoPolja: { color: '#472c50', fontFamily: 'Baloo2_700Bold' },
  plocice: { marginTop: 36, flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'center' },
  plocica: {
    width: 64, height: 70, borderRadius: 18, backgroundColor: '#F2F58C', borderWidth: 3, borderColor: '#f48794',
    alignItems: 'center', justifyContent: 'center',
  },
  plocicaIskoristena: { opacity: 0.25 },
  plocicaPogresna: { backgroundColor: '#ff9d9d', borderColor: '#d63b3b' },
  slovoPlocice: { color: '#472c50', fontFamily: 'Baloo2_700Bold', fontSize: 38 },
  poruka: { backgroundColor: '#fff1e9', borderRadius: 16, padding: 14, maxWidth: '90%', marginTop: 20 },
  tekst: { color: '#472c50', fontSize: 18, fontFamily: 'Baloo2_400Regular', textAlign: 'center' },
  akcija: { marginTop: 10, color: '#472c50', fontSize: 18, fontFamily: 'Baloo2_700Bold', textAlign: 'center' },
  zastor: {
    position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, backgroundColor: '#0006',
    alignItems: 'center', justifyContent: 'center', padding: 24, zIndex: 20,
  },
  cestitka: { backgroundColor: '#F2F58C', borderRadius: 30, padding: 28, alignItems: 'center', gap: 12, maxWidth: 340 },
  cestitkaNaslov: { color: '#f48794', fontFamily: 'Baloo2_700Bold', fontSize: 44 },
  dugme: { marginTop: 8, backgroundColor: '#f48794', borderRadius: 30, paddingVertical: 10, paddingHorizontal: 36 },
  dugmeTekst: { color: '#fff', fontFamily: 'Baloo2_700Bold', fontSize: 22 },
});
