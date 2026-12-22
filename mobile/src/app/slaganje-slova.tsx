import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator, Image, ImageBackground, ScrollView, StyleSheet, Text, TouchableOpacity,
  useWindowDimensions, View,
} from 'react-native';

import { adresaFajla, ApiGreska, izaberiApi, noviUUID, type PotvrdjenoSlovo, type SlaganjeSlova } from '@/api/igre-api';
import { IgraRezultat } from '@/components/igre/igra-rezultat';
import { IgraZaglavlje } from '@/components/igre/igra-zaglavlje';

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
  const { width } = useWindowDimensions();
  const jeProbno = probno === '1';
  const idPokusaja = Number(idPokusajaAktivnosti ?? (jeProbno ? 1 : 0)); // probni ekrani imaju odvojeno stanje
  const api = useMemo(() => izaberiApi(jeProbno), [jeProbno]);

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
    setGreska(undefined);
    api.slaganjeSlova(idPokusaja)
      .then((podaci) => {
        if (otkazano) return;
        setIgra(podaci);
        setPotvrdjena(podaci.potvrdjenaSlova);
        setZavrseno(podaci.potvrdjenaSlova.length >= podaci.brojSlova);
        // bodovi se dodjeljuju po slovima, pa se mogu izračunati iz potvrđenih slova
        setBodovi(Math.floor((podaci.maksimalniBodovi * podaci.potvrdjenaSlova.length) / Math.max(1, podaci.brojSlova)));
      })
      .catch((e) => { if (!otkazano) setGreska(e instanceof Error ? e.message : 'Učitavanje nije uspjelo.'); })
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
      <IgraZaglavlje naslov="Složi riječ" probno={jeProbno} uputa="Dodirni slova redom i složi riječ."
        chipovi={igra ? [`Slova: ${potvrdjena.length}/${igra.brojSlova}`, `Bodovi: ${bodovi}/${igra.maksimalniBodovi}`] : []} />

      <ScrollView contentContainerStyle={styles.sadrzaj}>
        {ucitavanje ? (
          <ActivityIndicator accessibilityLabel="Učitavanje" size="large" color="#472c50" style={styles.razmak} />
        ) : !igra ? (
          <View style={styles.kartica}>
            <Text style={styles.tekst}>{greska ?? 'Igra trenutno nije dostupna.'}</Text>
            <TouchableOpacity accessibilityRole="button" onPress={() => setPokusaj((n) => n + 1)}>
              <Text style={styles.akcija}>Pokušaj ponovo</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.kartica}>
            {slika && <Image source={{ uri: slika }} style={styles.slika} resizeMode="contain"
              accessibilityLabel="Slika uz riječ" />}

            <View style={styles.polja}>
              {redovi.map((pozicije, red) => (
                <View key={red} style={styles.redPolja}>
                  {pozicije.map((pozicija) => {
                    const znak = popunjene.get(pozicija);
                    const jeAktivno = pozicija === aktivna && !zavrseno;
                    return (
                      <TouchableOpacity key={pozicija} disabled={znak !== undefined || zavrseno}
                        accessibilityRole="button"
                        accessibilityLabel={znak ? `Polje ${pozicija + 1}: ${znak}` : `Prazno polje ${pozicija + 1}`}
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

            {greska && <Text style={styles.greska} accessibilityRole="alert">{greska}</Text>}

            <View style={styles.plocice}>
              {igra.ponudjenaSlova.map((znak, indeks) => {
                const iskoristena = iskoristene.has(indeks);
                return (
                  <TouchableOpacity key={indeks} disabled={iskoristena || saljem || zavrseno}
                    accessibilityRole="button" accessibilityLabel={`Slovo ${znak}`}
                    accessibilityState={{ disabled: iskoristena }}
                    onPress={() => void izaberiPlocicu(indeks)}
                    style={[styles.plocica, iskoristena && styles.plocicaIskoristena,
                      pogresna === indeks && styles.plocicaPogresna]}>
                    <Text style={styles.slovoPlocice}>{znak}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <Text style={styles.napomena}>{pogresna !== null ? 'To nije to slovo. Pokušaj ponovo.' : ' '}</Text>
          </View>
        )}
      </ScrollView>

      {zavrseno && igra && (
        <IgraRezultat naslov="Složi riječ" poruka="Bravo! Riječ je složena!" bodovi={bodovi} maksimum={igra.maksimalniBodovi} />
      )}
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  background: { flex: 1, width: '100%', height: '100%' },
  sadrzaj: { alignItems: 'center', paddingHorizontal: 14, paddingTop: 14, paddingBottom: 40 },
  razmak: { marginTop: 60 },
  kartica: {
    width: '100%', maxWidth: 700, backgroundColor: '#fffffff0', borderRadius: 24, borderWidth: 2, borderColor: '#f1e27a', padding: 16,
    alignItems: 'center', gap: 14,
  },
  slika: { width: 160, height: 160, borderRadius: 20 },
  polja: { alignItems: 'center', gap: 12, marginTop: 4 },
  redPolja: { flexDirection: 'row', gap: 8, justifyContent: 'center' },
  polje: {
    borderRadius: 14, borderWidth: 3, borderColor: '#f48794', backgroundColor: '#f6fbf9',
    alignItems: 'center', justifyContent: 'center',
  },
  poljeAktivno: { borderColor: '#33d3b3', backgroundColor: '#fff' },
  poljePuno: { backgroundColor: '#F2F58C', borderColor: '#93f4a5' },
  slovoPolja: { color: '#472c50', fontFamily: 'Baloo2_700Bold' },
  plocice: { marginTop: 8, flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'center' },
  plocica: {
    width: 62, height: 68, borderRadius: 18, backgroundColor: '#F2F58C', borderWidth: 2, borderColor: '#f1e27a',
    alignItems: 'center', justifyContent: 'center',
  },
  plocicaIskoristena: { opacity: 0.25 },
  plocicaPogresna: { backgroundColor: '#ff9d9d', borderColor: '#d63b3b' },
  slovoPlocice: { color: '#472c50', fontFamily: 'Baloo2_700Bold', fontSize: 36 },
  napomena: { color: '#d63b3b', fontSize: 14, fontFamily: 'Baloo2_400Regular', textAlign: 'center' },
  greska: { color: '#d63b3b', fontSize: 16, fontFamily: 'Baloo2_400Regular', textAlign: 'center' },
  tekst: { color: '#472c50', fontSize: 18, fontFamily: 'Baloo2_400Regular', textAlign: 'center' },
  akcija: { marginTop: 6, color: '#472c50', fontSize: 18, fontFamily: 'Baloo2_700Bold', textAlign: 'center' },
});
