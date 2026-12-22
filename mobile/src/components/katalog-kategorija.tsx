import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  ImageBackground,
  type ImageSourcePropType,
  type ImageStyle,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { apiUrl } from '../mobilni-api';
import { dohvatiLokalniProfil } from '../lib/lokalni-rezultati';

type Kategorija = {
  id: number;
  naziv: string;
  opis: string | null;
  idNadkategorije: number | null;
};

type Igrica = {
  id: number;
  idKategorije: number;
  naziv: string;
  opis: string | null;
  status: string;
};

const katalogApi = Platform.OS === 'web' && __DEV__ ? '/katalog-api' : apiUrl && `${apiUrl}/api`;

const slike = {
  pozadina: require('../../assets/images/pozadina.png'),
  matematika: require('../../assets/images/matematika.png'),
  svijet: require('../../assets/images/svijetOkoNas.png'),
  bajke: require('../../assets/images/bajke.png'),
  abc: require('../../assets/images/abc.png'),
  logika: require('../../assets/images/logika.png'),
  brojevi: require('../../assets/images/avanturaBrojeva.png'),
  geometrija: require('../../assets/images/geoSvemir.png'),
};

type IzgledPlocice = {
  slika: ImageSourcePropType;
  dimenzije: ImageStyle;
  boja?: string;
  sjena?: string;
};

const ilustracije = new Map<string, IzgledPlocice>([
  ['Matematika', { slika: slike.matematika, dimenzije: { width: 150, height: 140 }, boja: '#F4A261', sjena: '#e0ecbecc' }],
  ['Svijet oko nas', { slika: slike.svijet, dimenzije: { width: 110, height: 130 }, boja: '#457cd6cc', sjena: '#ddedafcc' }],
  ['Bajke', { slika: slike.bajke, dimenzije: { width: 120, height: 120, marginBottom: 6, marginLeft: 4 }, boja: '#3bbe53cc', sjena: '#dbe7bacc' }],
  ['ABC', { slika: slike.abc, dimenzije: { width: 140, height: 130 }, boja: '#ed7379cc', sjena: '#dde3efcc' }],
  ['Logika', { slika: slike.logika, dimenzije: { width: 140, height: 130 }, boja: '#FCD0C5', sjena: '#b32a75' }],
  ['Brojevi i računanje', { slika: slike.brojevi, dimenzije: { width: 120, height: 140 } }],
  ['Geometrija', { slika: slike.geometrija, dimenzije: { width: 100, height: 120 } }],
  ['Avantura brojeva', { slika: slike.brojevi, dimenzije: { width: 120, height: 140 } }],
  ['Brojčana misija', { slika: require('../../assets/images/brojcanaMisija.png'), dimenzije: { width: 110, height: 130 } }],
  ['Geometrijski svemir', { slika: slike.geometrija, dimenzije: { width: 100, height: 120 } }],
  ['Životinje', { slika: require('../../assets/images/zivotinje.png'), dimenzije: { width: 140, height: 150 } }],
  ['Geografija', { slika: require('../../assets/images/geografija.png'), dimenzije: { width: 140, height: 140 } }],
  ['Priroda', { slika: require('../../assets/images/priroda.png'), dimenzije: { width: 140, height: 140 } }],
  ['Mozgalice', { slika: require('../../assets/images/mozgalice.png'), dimenzije: { width: 130, height: 140 } }],
  ['Audio bajke', { slika: require('../../assets/images/slusanjeBajki.png'), dimenzije: { width: 100, height: 100, marginLeft: -30 } }],
  ['Čitanje bajki', { slika: require('../../assets/images/citanjeBajki.png'), dimenzije: { width: 90, height: 90, marginLeft: -30 } }],
  ['Slovo po slovo', { slika: require('../../assets/images/slovoPoSlovo.png'), dimenzije: { width: 130, height: 140 } }],
  ['Jezička avantura', { slika: require('../../assets/images/jezicnaAvantura.png'), dimenzije: { width: 120, height: 120 } }],
  ['Galaksija gramatike', { slika: require('../../assets/images/galaksijaGramatike.png'), dimenzije: { width: 120, height: 130, marginLeft: -5 } }],
]);

const redoslijedGlavnih = ['Matematika', 'Svijet oko nas', 'Bajke', 'ABC', 'Logika'];

type Tema = {
  pozadina: ImageSourcePropType;
  ikona?: ImageSourcePropType;
  naslov: { boja: string; podloga: string; sjena: string; padding: number; okvir?: string };
  plocica: { okvir: string; debljina: number; tekst: string; sjena: string };
  siroka?: boolean;
  tekstUnutra?: boolean;
};

const osnovnaTema: Tema = {
  pozadina: slike.pozadina,
  naslov: { boja: '#F2F58C', podloga: '#FCD0C5', sjena: '#1d2427', padding: 75 },
  plocica: { okvir: '#ffffff', debljina: 4, tekst: '#FCD0C5', sjena: '#1d2427' },
};

const teme = new Map<string, Tema>([
  ['Matematika', {
    ...osnovnaTema,
    pozadina: require('../../assets/images/pozadinaMath.png'),
    ikona: require('../../assets/images/mathIcon.png'),
    plocica: { okvir: '#ffffff', debljina: 4, tekst: '#f78fc4cc', sjena: '#e4f374cc' },
  }],
  ['Svijet oko nas', {
    pozadina: require('../../assets/images/pozadinaSvijetOkoNas.png'),
    ikona: slike.svijet,
    naslov: { boja: '#88f6f2', podloga: '#F2F58C', sjena: '#4437f7', padding: 60, okvir: '#f4c243' },
    plocica: { okvir: '#f8b334cc', debljina: 2, tekst: '#f8b334cc', sjena: '#edd391cc' },
  }],
  ['ABC', {
    pozadina: require('../../assets/images/pozadinaABC.png'),
    ikona: slike.abc,
    naslov: { boja: '#93f4a5', podloga: '#F2F58C', sjena: '#08311a', padding: 120, okvir: '#f48794' },
    plocica: { okvir: '#f48794', debljina: 2, tekst: '#f48794', sjena: '#edd391cc' },
  }],
  ['Bajke', {
    pozadina: require('../../assets/images/pozadinaBajke.png'),
    ikona: slike.bajke,
    naslov: { boja: '#a7f9ff', podloga: '#F2F58C', sjena: '#08311a', padding: 100 },
    plocica: { okvir: '#33d3b3', debljina: 2, tekst: '#f7bdaf', sjena: '#cb4961cc' },
    siroka: true,
    tekstUnutra: true,
  }],
  ['Logika', {
    pozadina: require('../../assets/images/pozadinaLogika.png'),
    ikona: slike.logika,
    naslov: { ...osnovnaTema.naslov, sjena: '#08311a', padding: 100 },
    plocica: { okvir: '#33d3b3', debljina: 2, tekst: '#FCD0C5', sjena: '#215a53cc' },
    siroka: true,
  }],
]);

function Plocica({
  naziv, tema, glavniEkran, onPress, detalji,
}: {
  naziv: string;
  tema: Tema;
  glavniEkran: boolean;
  onPress?: () => void;
  detalji?: string;
}) {
  const izgled = ilustracije.get(naziv);
  const oznaka = (
    <Text style={[
      styles.oznaka,
      tema.tekstUnutra && styles.oznakaUnutra,
      { color: glavniEkran ? izgled?.boja ?? tema.plocica.tekst : tema.plocica.tekst,
        textShadowColor: glavniEkran ? izgled?.sjena ?? tema.plocica.sjena : tema.plocica.sjena },
    ]}>
      {naziv}
    </Text>
  );
  const sadrzaj = (
    <>
      <View style={[
        styles.krug,
        glavniEkran && styles.glavniKrug,
        tema.siroka && styles.sirokaPlocica,
        tema.tekstUnutra && styles.vodoravnaPlocica,
        { borderColor: glavniEkran ? izgled?.boja ?? '#FCD0C5' : tema.plocica.okvir,
          borderWidth: tema.plocica.debljina },
      ]}>
        {izgled ? <Image source={izgled.slika} style={izgled.dimenzije} resizeMode="contain" /> : (
          <Text style={styles.slovo}>{naziv.charAt(0).toUpperCase()}</Text>
        )}
        {tema.tekstUnutra && oznaka}
      </View>
      {!tema.tekstUnutra && oznaka}
    </>
  );

  return onPress ? (
    <TouchableOpacity accessibilityRole="button" accessibilityLabel={naziv} onPress={onPress} style={styles.stavka}>
      {sadrzaj}
    </TouchableOpacity>
  ) : (
    <View accessible accessibilityLabel={detalji ? `${naziv}, ${detalji}` : naziv} style={styles.stavka}>
      {sadrzaj}
    </View>
  );
}

export function KatalogKategorija() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [kategorije, setKategorije] = useState<Kategorija[]>([]);
  const [ucitavanje, setUcitavanje] = useState(true);
  const [greska, setGreska] = useState<string>();
  const [pokusaj, setPokusaj] = useState(0);
  const [igrice, setIgrice] = useState<Igrica[]>();
  const [greskaIgrica, setGreskaIgrica] = useState(false);
  const glavniEkran = id === undefined;
  const kategorija = kategorije.find((stavka) => String(stavka.id) === id);
  const idKategorije = kategorija?.id;
  const potkategorija = kategorija?.idNadkategorije != null;

  useFocusEffect(useCallback(() => {
    if (idKategorije === undefined || !katalogApi) return;
    const controller = new AbortController();
    setIgrice(undefined);
    setGreskaIgrica(false);

    async function ucitajIgrice() {
      try {
        const profil = await dohvatiLokalniProfil();
        const idIgraca = profil && /^igrac:(\d+)$/.exec(profil.id)?.[1];
        if (!idIgraca) throw new Error('Nije izabran dječiji profil.');
        const odgovor = await fetch(`${katalogApi}/igraci/${idIgraca}/igrice`, {
          cache: 'no-store',
          signal: controller.signal,
        });
        if (!odgovor.ok) throw new Error(`HTTP ${odgovor.status}`);
        const lista: Igrica[] = await odgovor.json();
        if (!controller.signal.aborted) {
          setIgrice(lista.filter((igrica) => igrica.idKategorije === idKategorije && igrica.status === 'AKTIVNA'));
        }
      } catch {
        if (!controller.signal.aborted) setGreskaIgrica(true);
      }
    }

    void ucitajIgrice();
    return () => controller.abort();
  }, [idKategorije, pokusaj]));

  useFocusEffect(useCallback(() => {
    const controller = new AbortController();
    setUcitavanje(true);
    setGreska(undefined);

    async function ucitaj() {
      try {
        if (!katalogApi) {
          setGreska('Podesi EXPO_PUBLIC_API_URL za pristup kategorijama.');
          return;
        }
        const odgovor = await fetch(`${katalogApi}/kategorije`, {
          cache: 'no-store',
          signal: controller.signal,
        });
        if (!odgovor.ok) throw new Error(`HTTP ${odgovor.status}`);
        const lista: Kategorija[] = await odgovor.json();
        if (!controller.signal.aborted) setKategorije(lista);
      } catch {
        if (!controller.signal.aborted) setGreska('Kategorije trenutno nisu dostupne.');
      } finally {
        if (!controller.signal.aborted) setUcitavanje(false);
      }
    }

    void ucitaj();
    return () => controller.abort();
  }, [pokusaj]));

  const stavke = kategorije.filter((stavka) => stavka.idNadkategorije === (kategorija?.id ?? null));
  if (glavniEkran) {
    const redniBroj = (naziv: string) => {
      const indeks = redoslijedGlavnih.indexOf(naziv);
      return indeks === -1 ? redoslijedGlavnih.length : indeks;
    };
    stavke.sort((prva, druga) => redniBroj(prva.naziv) - redniBroj(druga.naziv));
  }
  const kategorijePoId = new Map(kategorije.map((stavka) => [stavka.id, stavka]));
  let glavnaKategorija = kategorija;
  while (glavnaKategorija?.idNadkategorije != null) {
    glavnaKategorija = kategorijePoId.get(glavnaKategorija.idNadkategorije);
  }
  const tema = teme.get(glavnaKategorija?.naziv ?? '') ?? osnovnaTema;
  const bajke = kategorija?.naziv === 'Bajke';
  const plociceKategorija = stavke.map((stavka) => (
    <Plocica
      key={`kategorija-${stavka.id}`}
      naziv={stavka.naziv}
      tema={tema}
      glavniEkran={glavniEkran}
      onPress={() => router.push({ pathname: './katalog-kategorija', params: { id: String(stavka.id) } })}
    />
  ));
  const plociceIgrica = igrice?.map((igrica) => {
    const status = igrica.status === 'NACRT' ? 'Nacrt' : igrica.status === 'AKTIVNA' ? 'Aktivna' :
      igrica.status === 'NEAKTIVNA' ? 'Neaktivna' : igrica.status;
    return (
      <Plocica
        key={`igrica-${igrica.id}`}
        onPress={() => router.push({ pathname: '/igrice', params: { kategorijaId: String(igrica.idKategorije), naziv: kategorija?.naziv ?? '', igricaId: String(igrica.id) } })}
        naziv={igrica.naziv}
        tema={tema}
        glavniEkran={false}
        detalji={[status, igrica.opis].filter(Boolean).join(', ')}
      />
    );
  }) ?? [];
  const brojKolona = tema.siroka ? 1 : 2;
  const grupe = potkategorija ? [plociceIgrica] : [plociceKategorija, plociceIgrica];
  const redovi = grupe.flatMap((plocice) =>
    Array.from({ length: Math.ceil(plocice.length / brojKolona) }, (_, indeks) =>
      plocice.slice(indeks * brojKolona, (indeks + 1) * brojKolona)));

  return (
    <ImageBackground source={tema.pozadina} resizeMode="cover" style={styles.background}>
      <ScrollView contentContainerStyle={styles.sadrzaj}>
        <Text
          accessibilityRole="header"
          style={[
            styles.naslov,
            { color: tema.naslov.boja, backgroundColor: tema.naslov.podloga,
              textShadowColor: tema.naslov.sjena, paddingHorizontal: potkategorija ? 24 : tema.naslov.padding,
              borderColor: tema.naslov.okvir, borderWidth: tema.naslov.okvir ? 2 : 0 },
            potkategorija && styles.naslovPotkategorije,
          ]}
        >
          {kategorija?.naziv ?? 'Kategorije'}
        </Text>
        {tema.ikona && <Image source={tema.ikona} style={[
          styles.ikonaKategorije,
          { borderColor: bajke ? tema.naslov.boja : tema.naslov.podloga,
            borderWidth: tema.siroka ? 4 : 6 },
        ]} />}
        {bajke && <>
          <Image source={require('../../assets/images/vila.png')} style={[styles.ukrasBajke, styles.vila]} />
          <Image source={require('../../assets/images/kocije.png')} style={[styles.ukrasBajke, styles.kocije]} />
        </>}

        <View style={styles.plocice}>
          {ucitavanje ? (
            <ActivityIndicator accessibilityLabel="Učitavanje kategorija" size="large" color="#472c50" />
          ) : greska ? (
            <View style={styles.poruka}>
              <Text style={styles.tekst}>{greska}</Text>
              <TouchableOpacity accessibilityRole="button" onPress={() => setPokusaj((broj) => broj + 1)}>
                <Text style={styles.akcija}>Pokušaj ponovo</Text>
              </TouchableOpacity>
            </View>
          ) : !glavniEkran && !kategorija ? (
            <Text style={[styles.poruka, styles.tekst]}>Kategorija nije pronađena.</Text>
          ) : (
            <>
              {kategorija?.opis ? <Text style={[styles.poruka, styles.tekst]}>{kategorija.opis}</Text> : null}
              {redovi.map((red, indeks) => (
                <View key={red[0].key} style={[
                  styles.red,
                  glavniEkran && styles.glavniRed,
                  tema.siroka && styles.sirokiRed,
                  glavniEkran && indeks > 0 && red.length === 1 && styles.zadnjiGlavniRed,
                ]}>
                  {red}
                </View>
              ))}
              {greskaIgrica && kategorija ? (
                <View style={styles.poruka}>
                  <Text style={styles.tekst}>Igrice trenutno nisu dostupne.</Text>
                  <TouchableOpacity accessibilityRole="button" onPress={() => setPokusaj((broj) => broj + 1)}>
                    <Text style={styles.akcija}>Pokušaj ponovo</Text>
                  </TouchableOpacity>
                </View>
              ) : kategorija && !igrice ? (
                <ActivityIndicator accessibilityLabel="Učitavanje igrica" color="#472c50" />
              ) : redovi.length === 0 ? (
                <Text style={[styles.poruka, styles.tekst]}>
                  {glavniEkran ? 'Trenutno nema kategorija.' :
                    !potkategorija ? 'Ova kategorija još nema potkategorija ni igrica.' :
                      'U ovoj potkategoriji još nema igrica.'}
                </Text>
              ) : null}
            </>
          )}
        </View>
      </ScrollView>
      <TouchableOpacity style={styles.menuButton} accessibilityRole="button" accessibilityLabel="Početna" onPress={() => router.push('/')}>
        <Image source={require('../../assets/images/menu.png')} style={styles.menuIcon} resizeMode="contain" />
      </TouchableOpacity>
      <TouchableOpacity
        style={styles.backButton}
        accessibilityRole="button"
        accessibilityLabel="Nazad"
        onPress={() => router.canGoBack() ? router.back() : router.replace(glavniEkran ? '/' : './katalog-kategorija')}
      >
        <Image source={require('../../assets/images/back.png')} style={styles.backIcon} resizeMode="contain" />
      </TouchableOpacity>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  background: { flex: 1, width: '100%', height: '100%' },
  sadrzaj: { alignItems: 'center', paddingBottom: 36 },
  menuButton: { position: 'absolute', top: 50, left: -35 },
  menuIcon: { width: 150, height: 90 },
  backButton: { position: 'absolute', top: 67, right: -14 },
  backIcon: { width: 100, height: 50 },
  naslov: {
    marginTop: 150,
    maxWidth: '98%',
    paddingVertical: 5,
    borderRadius: 40,
    fontSize: 34,
    fontFamily: 'Baloo2_700Bold',
    textAlign: 'center',
    textShadowOffset: { width: 2, height: 1 },
    textShadowRadius: 3,
  },
  naslovPotkategorije: { maxWidth: '92%' },
  ikonaKategorije: { width: 70, height: 70, borderRadius: 60, backgroundColor: '#F2F58C', marginTop: -15 },
  ukrasBajke: { position: 'absolute', top: 170, width: 80, height: 80 },
  vila: { marginLeft: -240 },
  kocije: { marginRight: -230 },
  plocice: { alignItems: 'center', width: '100%', marginTop: 60 },
  red: { flexDirection: 'row', gap: 30, marginBottom: 40, justifyContent: 'center', width: '100%' },
  glavniRed: { gap: 15, marginBottom: 30 },
  sirokiRed: { marginBottom: 30 },
  zadnjiGlavniRed: { marginTop: -20 },
  stavka: { alignItems: 'center', flexShrink: 1 },
  krug: {
    width: 130,
    height: 130,
    borderRadius: 65,
    backgroundColor: '#F2F58C',
    justifyContent: 'center',
    alignItems: 'center',
  },
  glavniKrug: { width: 120, height: 120, borderRadius: 60 },
  sirokaPlocica: { width: 300, borderRadius: 60 },
  vodoravnaPlocica: { flexDirection: 'row', paddingHorizontal: 10 },
  slovo: { color: '#472c50', fontFamily: 'Baloo2_700Bold', fontSize: 54 },
  oznaka: {
    marginTop: 3,
    maxWidth: 150,
    fontSize: 17,
    fontFamily: 'Baloo2_700Bold',
    textAlign: 'center',
    textShadowOffset: { width: 2, height: 1 },
    textShadowRadius: 3,
  },
  oznakaUnutra: { marginLeft: 10, marginTop: 0, fontSize: 25 },
  poruka: { backgroundColor: '#fff1e9', borderRadius: 16, padding: 14, maxWidth: '90%', marginBottom: 16 },
  tekst: { color: '#472c50', fontSize: 17, fontFamily: 'Baloo2_400Regular', textAlign: 'center' },
  akcija: { marginTop: 10, color: '#472c50', fontSize: 17, fontFamily: 'Baloo2_700Bold', textAlign: 'center' },
});
