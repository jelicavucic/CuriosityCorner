import PostavkeNaloga from './PostavkeNaloga';
import { useEffect, useState } from 'react';
import { useRouter } from 'expo-router';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { apiUrl, mobilniApi, provjeriOdgovor } from '../mobilni-api';

type Avatar = { id: number; naziv: string; putanjaSlike: string };
type Profil = { idIgraca: string; ime: string; avatar: Avatar | null };

function vrijemeAktivnosti(zavrsene: Rezultat[], sada = new Date()) {
  const godina = sada.getFullYear();
  const mjesec = sada.getMonth();
  const danas = new Date(godina, mjesec, sada.getDate()).getTime();
  const pocetakPerioda = new Date(godina, mjesec, sada.getDate() - 29).getTime();
  const intervali = zavrsene.map(r => ({
    od: Date.parse(r.vrijemePocetka),
    do: Date.parse(r.vrijemeZavrsetka ?? ''),
  })).filter(i => i.do > i.od && i.do > pocetakPerioda).sort((a, b) => a.od - b.od);

  function trajanje(pocetak: number, granica: number) {
    let kraj = pocetak;
    let ukupno = 0;
    for (const i of intervali) {
      if (i.od >= granica) break;
      ukupno += Math.max(0, Math.min(granica, i.do) - Math.max(kraj, i.od));
      kraj = Math.max(kraj, i.do);
    }
    const sekunde = Math.floor(ukupno / 1000);
    return [Math.floor(sekunde / 3600), Math.floor(sekunde / 60) % 60, sekunde % 60]
      .map(n => String(n).padStart(2, '0')).join(':');
  }
  return {
    danas: trajanje(danas, sada.getTime()),
    zadnjih30Dana: trajanje(pocetakPerioda, sada.getTime()),
  };
}

function izracunajNiz(zavrsene: Rezultat[], danas = new Date()) {
  // Kalendarske dane poredimo bez uticaja pomjeranja sata.
  const dan = (godina: number, mjesec: number, datum: number) =>
    Date.UTC(godina, mjesec - 1, datum) / 86400000;
  const danasnji = dan(danas.getFullYear(), danas.getMonth() + 1, danas.getDate());
  const dani = new Set<number>();
  for (const rezultat of zavrsene) {
    if (!rezultat.vrijemeZavrsetka) continue;
    const [g, m, d] = rezultat.vrijemeZavrsetka.slice(0, 10).split('-').map(Number);
    const datum = dan(g, m, d);
    if (datum <= danasnji) dani.add(datum);
  }

  let prethodni = -Infinity;
  let duzina = 0;
  let najduzi = 0;
  for (const datum of [...dani].sort((a, b) => a - b)) {
    duzina = datum === prethodni + 1 ? duzina + 1 : 1;
    najduzi = Math.max(najduzi, duzina);
    prethodni = datum;
  }
  return { trenutni: prethodni >= danasnji - 1 ? duzina : 0, najduzi };
}

function brojDana(broj: number) {
  return broj + (broj % 10 === 1 && broj % 100 !== 11 ? ' dan' : ' dana');
}

type Statistika = { bodovi: number; vrijeme: ReturnType<typeof vrijemeAktivnosti>; niz: ReturnType<typeof izracunajNiz>; zavrsene: Set<number>; aktivnosti: number; igrice: number; nivoi: number };
function ukupnoBodova(rezultati: Rezultat[]) {
  // Svaki pokušaj ima svoj zbir bodova, uključujući ponovljene igre.
  const bodovi = new Map<number, number>();
  for (const r of rezultati) {
    if (!Number.isInteger(r.idPokusajaAktivnosti) || !Number.isFinite(r.osvojeniBodovi)) {
      throw new Error('Nedostaju bodovi aktivnosti.');
    }
    bodovi.set(r.idPokusajaAktivnosti, r.osvojeniBodovi);
  }
  return [...bodovi.values()].reduce((zbir, broj) => zbir + broj, 0);
}

type Rezultat = { idPokusajaAktivnosti: number; osvojeniBodovi: number; vrijemePocetka: string; vrijemeZavrsetka: string | null; idAktivnosti: number; statusAktivnosti: string };
type Napredak = { ukupniBodovi: number; brojZavrsenihNivoa: number; nivoi: { idIgrice: number }[] };

async function ucitajStatistiku(id: string, signal: AbortSignal): Promise<Statistika> {
  async function dohvati(ruta: string) {
    const odgovor = await mobilniApi('/api/igraci/' + encodeURIComponent(id) + '/' + ruta, { signal });
    await provjeriOdgovor(odgovor, 'Statistika se nije mogla učitati.');
    return odgovor.json();
  }

  const [napredak, rezultati]: [Napredak, Rezultat[]] = await Promise.all([
    dohvati('napredak'),
    dohvati('rezultati-aktivnosti'),
  ]);
  if (!Array.isArray(napredak?.nivoi) || !Number.isInteger(napredak.brojZavrsenihNivoa)
      || !Number.isFinite(napredak.ukupniBodovi) || !Array.isArray(rezultati)) {
    throw new Error('Neispravan odgovor za statistiku.');
  }
  const zavrsene = rezultati.filter(r => r.statusAktivnosti === 'ZAVRSEN');
  const ids = new Set(zavrsene.map(r => r.idAktivnosti));
  return {
    bodovi: ukupnoBodova(rezultati),
    vrijeme: vrijemeAktivnosti(zavrsene),
    niz: izracunajNiz(zavrsene),
    zavrsene: ids,
    aktivnosti: ids.size,
    igrice: new Set(napredak.nivoi.map(n => n.idIgrice)).size,
    nivoi: napredak.brojZavrsenihNivoa,
  };
}

function KarticeNapretka({ id }: { id: string }) {
  const [podaci, setPodaci] = useState<Statistika | null>(null);
  const [greska, setGreska] = useState<string | null>(null);
  const [pokusaj, setPokusaj] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;
    void ucitajStatistiku(id, signal)
      .then(rezultat => { if (!signal.aborted) setPodaci(rezultat); })
      .catch(uzrok => {
        if (!signal.aborted) setGreska(uzrok instanceof Error ? uzrok.message : 'Greška pri učitavanju.');
      });
    return () => controller.abort();
  }, [id, pokusaj]);

  if (greska) return (
    <View style={styles.profileMessage}>
      <Text style={styles.profileMessageText}>{greska}</Text>
      <Pressable accessibilityRole="button" onPress={() => { setGreska(null); setPokusaj(p => p + 1); }}>
        <Text style={styles.profileMessageText}>Pokušaj ponovo</Text>
      </Pressable>
    </View>
  );
  if (!podaci) return <ActivityIndicator accessibilityLabel="Učitavam statistiku" color="#238A7B" />;

  const dodatneStatistike = [
    { naziv: 'Ukupni bodovi\nsvi pokušaji', vrijednost: podaci.bodovi, ikona: '🌟', boja: '#FCE8F0' },
    { naziv: 'Vrijeme učenja\ndanas', vrijednost: podaci.vrijeme.danas, ikona: '⏱️', boja: '#E9E3FA' },
    { naziv: 'Ukupno vrijeme\nposljednjih 30 dana', vrijednost: podaci.vrijeme.zadnjih30Dana, ikona: '📅', boja: '#FFF1D5' },
  ];

  const niz = podaci.niz;
  const zbirneStatistike = [
    { broj: podaci.aktivnosti, naziv: 'Završene aktivnosti', ikona: '✅', boja: '#E5F5E7' },
    { broj: podaci.igrice, naziv: 'Igrica', ikona: '🎮', boja: '#EEE8FA' },
    { broj: podaci.nivoi, naziv: 'Završeni nivoi', ikona: '🏅', boja: '#FFF2CC' },
  ];
  return (
    <>
      <View style={styles.streakCard}>
        <View style={styles.streakMark}><Text style={styles.streakMarkText}>🔥</Text></View>
        <View style={styles.streakCopy}>
          <Text style={styles.streakTitle}>{niz.trenutni ? brojDana(niz.trenutni) + ' zaredom!' : 'Započni niz danas!'}</Text>
          <Text style={styles.muted}>Svaki dan učimo nešto novo.</Text>
        </View>
        <View style={styles.trophy}>
          <Text style={styles.trophyMark}>🏆</Text>
          <Text style={styles.trophyLabel}>Najduži niz</Text>
          <Text style={styles.trophyValue}>{brojDana(niz.najduzi)}</Text>
        </View>
      </View>

      <View style={styles.summaryRow}>
        {zbirneStatistike.map((stat) => (
          <View key={stat.naziv} style={[styles.summaryCard, { backgroundColor: stat.boja }]}>
            <View style={styles.summaryMark}><Text style={styles.summaryMarkText}>{stat.ikona}</Text></View>
            <Text style={styles.summaryNumber}>{stat.broj}</Text>
            <Text style={styles.summaryLabel}>{stat.naziv}</Text>
          </View>
        ))}
      </View>
      <NapredakKategorija zavrsene={podaci.zavrsene} />
      <View style={styles.detailStatsRow}>
        {dodatneStatistike.map((stat) => (
          <View key={stat.naziv} style={[styles.detailCard, { backgroundColor: stat.boja }]}>
            <View style={styles.detailMark}><Text style={styles.detailMarkText}>{stat.ikona}</Text></View>
            <Text style={styles.detailValue} numberOfLines={1} adjustsFontSizeToFit>{stat.vrijednost}</Text>
            <Text style={styles.detailLabel}>{stat.naziv}</Text>
          </View>
        ))}
      </View>
    </>
  );
}

type Kategorija = { id: number; naziv: string; idNadkategorije: number | null };
type Katalog = {
  kategorije: Kategorija[];
  igrice: { id: number; idKategorije: number; status: string }[];
  nivoi: { id: number; idIgrice: number }[];
  aktivnosti: { id: number; idNivoa: number }[];
};

function grupisi(katalog: Katalog) {
  const poId = new Map(katalog.kategorije.map(k => [k.id, k]));
  const grupe = katalog.kategorije.filter(k => k.idNadkategorije == null)
    .map(k => ({ ...k, ids: new Set<number>() }));
  const poKategoriji = new Map(grupe.map(g => [g.id, g.ids]));
  const poIgri = new Map<number, Set<number>>();
  for (const igra of katalog.igrice) {
    if (igra.status !== 'AKTIVNA') continue;
    let k = poId.get(igra.idKategorije);
    const posjecene = new Set<number>();
    while (k && k.idNadkategorije != null && !posjecene.has(k.id)) {
      posjecene.add(k.id);
      k = poId.get(k.idNadkategorije);
    }
    const ids = k && poKategoriji.get(k.id);
    if (ids) poIgri.set(igra.id, ids);
  }
  const poNivou = new Map(katalog.nivoi.map(n => [n.id, poIgri.get(n.idIgrice)]));
  for (const aktivnost of katalog.aktivnosti) {
    poNivou.get(aktivnost.idNivoa)?.add(aktivnost.id);
  }
  return grupe;
}

function prebroj(ids: Set<number>, zavrsene: Set<number>) {
  return { ukupno: ids.size, gotovo: [...ids].filter(id => zavrsene.has(id)).length };
}

const izgled = [
  { naziv: 'Matematika', ikona: require('../../assets/images/matematika.png'), boja: '#F08AB5' },
  { naziv: 'Svijet oko nas', ikona: require('../../assets/images/svijetOkoNas.png'), boja: '#71C99A' },
  { naziv: 'Logika', ikona: require('../../assets/images/logika.png'), boja: '#9C83DF' },
  { naziv: 'Bajke', ikona: require('../../assets/images/bajke.png'), boja: '#F2B957' },
  { naziv: 'ABC', ikona: require('../../assets/images/abc.png'), boja: '#62B9D8' },
];

function NapredakKategorija({ zavrsene }: { zavrsene: Set<number> }) {
  const [grupe, setGrupe] = useState<ReturnType<typeof grupisi> | null>(null);
  const [greska, setGreska] = useState(false);
  const [pokusaj, setPokusaj] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;
    async function lista(ruta: string) {
      const odgovor = await mobilniApi('/api/' + ruta, { signal });
      await provjeriOdgovor(odgovor, 'Katalog nije dostupan.');
      const podaci = await odgovor.json();
      if (!Array.isArray(podaci)) throw new Error('Neispravan katalog.');
      return podaci;
    }
    void Promise.all([lista('kategorije'), lista('igrice'), lista('nivoi'), lista('aktivnosti')])
      .then(([kategorije, igrice, nivoi, aktivnosti]) => {
        if (!signal.aborted) setGrupe(grupisi({ kategorije, igrice, nivoi, aktivnosti }));
      })
      .catch(() => { if (!signal.aborted) setGreska(true); });
    return () => controller.abort();
  }, [pokusaj]);

  if (greska) return (
    <Pressable accessibilityRole="button" onPress={() => { setGreska(false); setPokusaj(p => p + 1); }}>
      <Text style={styles.profileMessageText}>Kategorije nisu učitane. Pokušaj ponovo</Text>
    </Pressable>
  );
  if (!grupe) return <ActivityIndicator accessibilityLabel="Učitavam kategorije" color="#238A7B" />;
  if (!grupe.length) return <Text style={styles.muted}>Nema dostupnih kategorija.</Text>;
  const kategorije = grupe.map(g => {
    const stil = izgled.find(i => i.naziv === g.naziv);
    return { id: g.id, naziv: g.naziv, ikona: stil?.ikona ?? require('../../assets/images/logo.png'),
      boja: stil?.boja ?? '#238A7B', ...prebroj(g.ids, zavrsene) };
  });
  return (
    <>
      <Text style={styles.sectionTitle}>Napredak po kategorijama</Text>
      {kategorije.map((item) => {
        const procenat = item.ukupno ? Math.round(100 * item.gotovo / item.ukupno) : 0;
        return (
          <View key={item.id} style={styles.categoryCard}>
            <Image source={item.ikona} style={styles.categoryEmoji} resizeMode="contain" />
            <View style={styles.categoryContent}>
              <View style={styles.categoryTop}>
                <View>
                  <Text style={styles.categoryName}>{item.naziv}</Text>
                  <Text style={styles.muted}>{item.ukupno ? item.gotovo + ' od ' + item.ukupno + ' aktivnosti' : 'Nema dostupnih aktivnosti'}</Text>
                </View>
                <Text style={styles.percent}>{item.ukupno ? procenat + '%' : '—'}</Text>
              </View>
              <View style={styles.progressTrack}>
                <View style={[styles.progressFill, { width: `${procenat}%`, backgroundColor: item.boja }]} />
              </View>
            </View>
            <Text style={styles.chevron}>{'>'}</Text>
          </View>
        );
      })}
    </>
  );
}

function avatarUrl(avatar: Avatar | null) {
  if (!avatar?.putanjaSlike) return null;
  if (/^https?:\/\//i.test(avatar.putanjaSlike)) return avatar.putanjaSlike;
  return apiUrl ? `${apiUrl}${avatar.putanjaSlike.startsWith('/') ? '' : '/'}${avatar.putanjaSlike}` : null;
}

export default function NapredakScreen() {
  const router = useRouter();
  const [profili, setProfili] = useState<Profil[]>([]);
  const [odabraniId, setOdabraniId] = useState<string | null>(null);
  const [ucitavanjeProfila, setUcitavanjeProfila] = useState(true);
  const [greskaProfila, setGreskaProfila] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let aktivan = true;
    void mobilniApi('/api/igraci', { signal: controller.signal })
      .then(async (odgovor) => {
        await provjeriOdgovor(odgovor, 'Profili se nisu mogli učitati.');
        const podaci: Profil[] = await odgovor.json();
        if (!Array.isArray(podaci)) throw new Error('Backend je vratio neispravnu listu profila.');
        if (aktivan) {
          setProfili(podaci);
          setOdabraniId(podaci[0]?.idIgraca ?? null);
        }
      })
      .catch((uzrok) => {
        if (aktivan && !controller.signal.aborted) {
          setGreskaProfila(uzrok instanceof Error ? uzrok.message : 'Profili se nisu mogli učitati.');
        }
      })
      .finally(() => { if (aktivan) setUcitavanjeProfila(false); });
    return () => { aktivan = false; controller.abort(); };
  }, []);

  const odabraniIndeks = profili.findIndex((profil) => profil.idIgraca === odabraniId);
  const odabraniProfil = profili[odabraniIndeks] ?? profili[0] ?? null;
  const pomjeriIzbor = (pomak: number) => {
    if (profili.length < 2) return;
    const trenutni = Math.max(0, odabraniIndeks);
    const sljedeci = (trenutni + pomak + profili.length) % profili.length;
    setOdabraniId(profili[sljedeci].idIgraca);
  };

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel="Nazad na naloge" onPress={() => router.replace('/login')} style={styles.headerButton}>
          <Text style={styles.headerIcon}>←</Text>
        </Pressable>
        <Image source={require('../../assets/images/napredak1.png')} style={styles.ikonaNapretka} resizeMode="contain" />
        <PostavkeNaloga />
      </View>

      <Text style={styles.title}>{odabraniProfil ? `Napredak: ${odabraniProfil.ime}` : 'Napredak'}</Text>

      <View style={styles.profileRow}>
        <Pressable accessibilityRole="button" accessibilityLabel="Prethodni profil" onPress={() => pomjeriIzbor(-1)} style={styles.arrowButton}>
          <Text style={styles.arrow}>‹</Text>
        </Pressable>
        {ucitavanjeProfila ? (
          <View style={styles.profileMessage}><ActivityIndicator color="#238A7B" /><Text style={styles.profileMessageText}>Učitavam profile...</Text></View>
        ) : greskaProfila ? (
          <Text style={styles.profileMessageText}>{greskaProfila}</Text>
        ) : profili.length === 0 ? (
          <Text style={styles.profileMessageText}>Nema profila na ovom roditeljskom nalogu.</Text>
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.profilesList}>
            {profili.map((profil) => {
              const izabran = profil.idIgraca === odabraniProfil?.idIgraca;
              const slika = avatarUrl(profil.avatar);
              return (
                <Pressable key={profil.idIgraca} accessibilityRole="button" accessibilityLabel={`Prikaži napredak profila ${profil.ime}`} accessibilityState={{ selected: izabran }} onPress={() => setOdabraniId(profil.idIgraca)} style={[styles.profile, izabran && styles.activeProfile]}>
                  <View style={styles.avatarWrap}>
                    {slika ? <Image source={{ uri: slika }} style={styles.avatar} resizeMode="contain" /> : <View style={styles.avatarFallback}><Text style={styles.avatarInitial}>{profil.ime.trim().charAt(0).toUpperCase()}</Text></View>}
                    {izabran ? <Text style={styles.check}>✓</Text> : null}
                  </View>
                  <Text numberOfLines={1} style={[styles.profileName, izabran && styles.activeProfileName]}>{profil.ime}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        )}
        <Pressable accessibilityRole="button" accessibilityLabel="Sljedeći profil" onPress={() => pomjeriIzbor(1)} style={styles.arrowButton}>
          <Text style={styles.arrow}>›</Text>
        </Pressable>
      </View>

      {odabraniProfil && <KarticeNapretka key={odabraniProfil.idIgraca} id={odabraniProfil.idIgraca} />}

    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: '#B5EADF' },
  container: { paddingHorizontal: 20, paddingTop: 56, paddingBottom: 32 },
  header: { height: 76, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  headerButton: { width: 46, height: 46, alignItems: 'center', justifyContent: 'center', borderRadius: 23, backgroundColor: '#FFF5B3' },
  headerIcon: { color: '#317E72', fontSize: 26, fontWeight: '700', lineHeight: 32, textAlign: 'center' },
  ikonaNapretka: { position: 'absolute', left: '50%', marginLeft: -66, width: 132, height: 76, backgroundColor: 'transparent' },
  title: { alignSelf: 'center', overflow: 'hidden', marginTop: 10, marginBottom: 16, paddingHorizontal: 24, paddingVertical: 8, borderRadius: 24, backgroundColor: '#FFDAD0', color: '#80575A', fontFamily: 'Baloo2_700Bold', fontSize: 23 },
  profileRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 18, minHeight: 94 },
  arrowButton: { width: 32, alignItems: 'center', justifyContent: 'center' },
  arrow: { color: '#8A7C9D', fontSize: 28, fontWeight: '700' },
  profilesList: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', gap: 10, paddingHorizontal: 4 },
  profileMessage: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 6 },
  profileMessageText: { flex: 1, color: '#476D65', fontFamily: 'Baloo2_400Regular', fontSize: 13, textAlign: 'center', textAlignVertical: 'center' },
  profile: { width: 112, minHeight: 92, alignItems: 'center', justifyContent: 'center', padding: 8, borderRadius: 20 },
  activeProfile: { backgroundColor: '#D5F5E7' },
  avatarWrap: { position: 'relative', width: 54, height: 54, alignItems: 'center', justifyContent: 'center' },
  avatar: { width: 52, height: 52, borderRadius: 26 },
  avatarFallback: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFDAD0' },
  avatarInitial: { color: '#80575A', fontFamily: 'Baloo2_700Bold', fontSize: 22 },
  check: { position: 'absolute', right: -5, bottom: -1, minWidth: 21, height: 21, paddingHorizontal: 3, borderRadius: 11, backgroundColor: '#6BC18A', color: '#FFFFFF', textAlign: 'center', textAlignVertical: 'center', overflow: 'hidden', fontSize: 9, fontFamily: 'Baloo2_700Bold' },
  profileName: { maxWidth: 102, marginTop: 3, color: '#777080', fontFamily: 'Baloo2_400Regular', fontSize: 13, textAlign: 'center' },
  activeProfileName: { color: '#25665B', fontFamily: 'Baloo2_700Bold' },
  streakCard: { flexDirection: 'row', alignItems: 'center', padding: 14, borderRadius: 24, backgroundColor: '#FFF5B3', marginBottom: 14 },
  streakMark: { width: 42, height: 42, marginRight: 10, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFDAD0' },
  streakMarkText: { color: '#80575A', fontFamily: 'Baloo2_700Bold', fontSize: 11 },
  streakCopy: { flex: 1 },
  streakTitle: { color: '#285F56', fontFamily: 'Baloo2_700Bold', fontSize: 16 },
  muted: { color: '#476D65', fontFamily: 'Baloo2_400Regular', fontSize: 12, marginTop: 4 },
  trophy: { alignItems: 'center', paddingLeft: 10, borderLeftWidth: 1, borderLeftColor: '#F0E2C5' },
  trophyMark: { color: '#765C35', fontFamily: 'Baloo2_700Bold', fontSize: 16 },
  trophyLabel: { color: '#8B8490', fontFamily: 'Baloo2_400Regular', fontSize: 10, marginTop: 2 },
  trophyValue: { color: '#765C35', fontFamily: 'Baloo2_700Bold', fontSize: 12, marginTop: 2 },
  summaryRow: { flexDirection: 'row', gap: 9, marginBottom: 20 },
  summaryCard: { flex: 1, minHeight: 105, borderRadius: 24, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4, paddingVertical: 10, borderWidth: 1, borderColor: '#FFFFFF' },
  summaryMark: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF99' },
  summaryMarkText: { color: '#317E72', fontFamily: 'Baloo2_700Bold', fontSize: 14 },
  summaryNumber: { color: '#25665B', fontFamily: 'Baloo2_700Bold', fontSize: 22, marginTop: 3 },
  summaryLabel: { color: '#476D65', fontFamily: 'Baloo2_400Regular', fontSize: 10, textAlign: 'center', marginTop: 2 },
  sectionTitle: { color: '#F27C8D', fontFamily: 'Baloo2_700Bold', fontSize: 21, marginBottom: 10 },
  categoryCard: { flexDirection: 'row', alignItems: 'center', padding: 12, marginBottom: 9, borderRadius: 24, backgroundColor: '#F5FCF7' },
  categoryEmoji: { width: 46, height: 46, marginRight: 8 },
  categoryContent: { flex: 1 },
  categoryTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  categoryName: { color: '#25665B', fontFamily: 'Baloo2_700Bold', fontSize: 15 },
  percent: { color: '#317E72', fontFamily: 'Baloo2_700Bold', fontSize: 14 },
  progressTrack: { height: 8, borderRadius: 5, backgroundColor: '#DDEDE6', overflow: 'hidden', marginTop: 8 },
  progressFill: { height: '100%', borderRadius: 5 },
  chevron: { color: '#A69BAC', fontSize: 25, marginLeft: 8 },
  detailStatsRow: { flexDirection: 'row', gap: 8, marginTop: 10, marginBottom: 17 },
  detailCard: { flex: 1, minWidth: 0, minHeight: 112, borderRadius: 24, alignItems: 'center', justifyContent: 'center', padding: 8, borderWidth: 1, borderColor: '#FFFFFF' },
  detailMark: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF99' },
  detailMarkText: { color: '#49627B', fontFamily: 'Baloo2_700Bold', fontSize: 13 },
  detailValue: { color: '#25665B', fontFamily: 'Baloo2_700Bold', fontSize: 18, marginTop: 4 },
  detailLabel: { color: '#476D65', fontFamily: 'Baloo2_400Regular', fontSize: 10, textAlign: 'center', marginTop: 3 },
});