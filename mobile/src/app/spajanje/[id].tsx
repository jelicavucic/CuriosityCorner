import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ApiError, apiGet, apiPost } from '@/api/client';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/async-state';
import { izracunajBodove, procitajMaksimum, useSacuvajProbniRezultat } from '@/lib/probni-bodovi';
import { noviUUID } from '@/api/igre-api';
import { posaljiPotez, stanjePoteza } from '@/api/potezi-nivoa';
import { PozadinaIgre } from '@/components/pozadina-igre';
import { NazadNaNivo } from '@/components/nazad-na-nivo';

type SpajanjeRaspored = {
  lijevo: number[];
  desno: number[];
};

type Sadrzaj = {
  id: number;
  tekst: string | null;
  putanjaSlike: string | null;
  alternativniTekst: string | null;
};

type ProvjeraResponse = { tacan: boolean };
type OdabraniPar = { lijeviId: number; desniId: number };
type Veza = OdabraniPar & { boja: string };

const BOJE_PAROVA = ['#7048E8', '#1677D2', '#E87516', '#087F8C', '#C23B83', '#557A16', '#B33A3A', '#5946A8'];

const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, '');

function punaPutanjaSlike(path: string | null) {
  if (!path) return undefined;
  if (/^https?:\/\//i.test(path)) return path;
  return API_BASE_URL ? `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}` : undefined;
}

export default function SpajanjeScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string | string[]; bodovi?: string | string[]; idPokusajaAktivnosti?: string }>();
  const idPokusaja = params.idPokusajaAktivnosti;
  const serverski = idPokusaja !== undefined;
  const zahtjev = useRef<{ kljuc: string; id: string } | null>(null);
  const [serverskiBodovi, setServerskiBodovi] = useState(0);
  const rawId = Array.isArray(params.id) ? params.id[0] : params.id;
  const activityId = Number(rawId);
  const validId = Number.isInteger(activityId) && activityId > 0;

  const [raspored, setRaspored] = useState<SpajanjeRaspored | null>(null);
  const [sadrzaji, setSadrzaji] = useState<Record<number, Sadrzaj>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [izabraniLijevi, setIzabraniLijevi] = useState<number | null>(null);
  const [izabraniDesni, setIzabraniDesni] = useState<number | null>(null);
  const [spojeni, setSpojeni] = useState<Veza[]>([]);
  const [pogresanPar, setPogresanPar] = useState<OdabraniPar | null>(null);
  const [provjeraUToku, setProvjeraUToku] = useState(false);
  const [povratnaInfo, setPovratnaInfo] = useState<string | null>(null);
  const [greskaPoteza, setGreskaPoteza] = useState<string | null>(null);
  const [greske, setGreske] = useState(0);
  const pendingPair = useRef<OdabraniPar | null>(null);

  const ucitaj = useCallback(async () => {
    if (!validId) {
      setError('Nedostaje ispravan ID aktivnosti za spajanje.');
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    pendingPair.current = null;
    try {
      const podaci = await apiGet<SpajanjeRaspored>(`/api/aktivnosti/${activityId}/spajanje`);
      if (!Array.isArray(podaci.lijevo) || !Array.isArray(podaci.desno)) {
        throw new ApiError('Raspored spajanja nema očekivani format.');
      }
      const ids = [...new Set([...podaci.lijevo, ...podaci.desno])];
      const zapisi = await Promise.all(
        ids.map((id) => apiGet<Sadrzaj>(`/api/sadrzaji/${id}`)),
      );
      setRaspored(podaci);
      setSadrzaji(Object.fromEntries(zapisi.map((zapis) => [zapis.id, zapis])));
      setPogresanPar(null);
      if (serverski) {
        if (!idPokusaja || !/^\d+$/.test(idPokusaja)) throw new Error('Pokušaj nije ispravan.');
        const stanje = await stanjePoteza(idPokusaja);
        const potezi = stanje.potezi.filter(p => p.vrsta === 'spajanje-par');
        setSpojeni(potezi.filter(p => p.tacno).map(p => {
          const [lijeviId, desniId] = p.sadrzaj.split(':').map(Number);
          return { lijeviId, desniId, boja: BOJE_PAROVA[Math.max(0, podaci.lijevo.indexOf(lijeviId)) % BOJE_PAROVA.length] };
        }));
        setServerskiBodovi(stanje.osvojeniBodovi);
        setGreske(potezi.filter(p => !p.tacno).length);
      } else { setSpojeni([]); setGreske(0); }
      setIzabraniLijevi(null);
      setIzabraniDesni(null);
      setPovratnaInfo(null);
      setGreskaPoteza(null);
    } catch (uzrok) {
      setError(uzrok instanceof Error ? uzrok.message : 'Učitavanje spajanja nije uspjelo.');
    } finally {
      setLoading(false);
    }
  }, [activityId, validId, serverski, idPokusaja]);

  useEffect(() => {
    void ucitaj();
  }, [ucitaj]);

  const sviParoviZavrseni = useMemo(
    () => Boolean(raspored && raspored.lijevo.length > 0 && spojeni.length === raspored.lijevo.length),
    [raspored, spojeni.length],
  );
  const maksimum = procitajMaksimum(params.bodovi);
  const bodovi = serverski ? serverskiBodovi : maksimum === null ? null : izracunajBodove(maksimum, spojeni.length, raspored?.lijevo.length ?? 0, greske);
  const porukaBodova = useSacuvajProbniRezultat('spajanje', activityId, bodovi, !serverski && sviParoviZavrseni);
  useEffect(() => {
    if (!serverski || !sviParoviZavrseni) return;
    const timer = setTimeout(() => { if (router.canGoBack()) router.back(); }, 2200);
    return () => clearTimeout(timer);
  }, [serverski, sviParoviZavrseni, router]);

  const provjeriPar = useCallback(async (par: OdabraniPar) => {
    pendingPair.current = par;
    setProvjeraUToku(true);
    setGreskaPoteza(null);
    setPovratnaInfo(null);
    try {
      let rezultat: ProvjeraResponse;
      if (serverski) {
        if (!idPokusaja) throw new Error('Pokušaj nije ispravan.');
        const kljuc = `${par.lijeviId}:${par.desniId}`;
        if (zahtjev.current?.kljuc !== kljuc) zahtjev.current = { kljuc, id: noviUUID() };
        const odgovor = await posaljiPotez(idPokusaja, 'spajanje', { idZahtjeva: zahtjev.current.id, idLijevogSadrzaja: par.lijeviId, idDesnogSadrzaja: par.desniId });
        rezultat = { tacan: odgovor.tacno }; setServerskiBodovi(odgovor.osvojeniBodovi); zahtjev.current = null;
      } else rezultat = await apiPost<ProvjeraResponse>(
        `/api/aktivnosti/${activityId}/spajanje/provjera`,
        {
          idLijevogSadrzaja: par.lijeviId,
          idDesnogSadrzaja: par.desniId,
        },
      );
      if (rezultat.tacan) {
        setPogresanPar(null);
        setSpojeni((trenutni) => [...trenutni, {
          ...par,
          boja: bojaZaLijevi(par.lijeviId),
        }]);
        setIzabraniLijevi(null);
        setIzabraniDesni(null);
        setPovratnaInfo('Tačno! Pronađen je par.');

      } else {
        setGreske(broj => broj + 1);
        setPogresanPar(par);
        setTimeout(() => setPogresanPar((trenutni) =>
          trenutni?.lijeviId === par.lijeviId && trenutni.desniId === par.desniId ? null : trenutni
        ), 900);
        setIzabraniLijevi(null);
        setIzabraniDesni(null);
        setPovratnaInfo('Ovaj par se ne poklapa. Pokušajte ponovo.');
      }
      pendingPair.current = null;
    } catch (uzrok) {
      setGreskaPoteza(uzrok instanceof Error ? uzrok.message : 'Provjera para nije uspjela.');
    } finally {
      setProvjeraUToku(false);
    }
  }, [activityId, raspored, serverski, idPokusaja]);

  useEffect(() => {
    if (izabraniLijevi !== null && izabraniDesni !== null && !provjeraUToku && pendingPair.current === null) {
      void provjeriPar({ lijeviId: izabraniLijevi, desniId: izabraniDesni });
    }
  }, [izabraniLijevi, izabraniDesni, provjeraUToku, provjeriPar]);

  const bojaZaLijevi = (id: number) => {
    const redniBroj = raspored?.lijevo.indexOf(id) ?? 0;
    return BOJE_PAROVA[(redniBroj < 0 ? 0 : redniBroj) % BOJE_PAROVA.length];
  };

  const ukloniVezu = (veza: Veza) => {
    if (serverski) return;
    if (sviParoviZavrseni) return;
    setSpojeni((trenutni) => trenutni.filter((stavka) => stavka.lijeviId !== veza.lijeviId));
    setPovratnaInfo('Veza je uklonjena. Možete ponovo pokušati ovaj par.');
  };

  const izaberiLijevi = (id: number) => {
    if (provjeraUToku || greskaPoteza) return;
    const veza = spojeni.find((stavka) => stavka.lijeviId === id);
    if (veza) return ukloniVezu(veza);
    setPovratnaInfo(null);
    setPogresanPar(null);
    setIzabraniLijevi((trenutni) => trenutni === id ? null : id);
  };

  const izaberiDesni = (id: number) => {
    if (provjeraUToku || greskaPoteza) return;
    const veza = spojeni.find((stavka) => stavka.desniId === id);
    if (veza) return ukloniVezu(veza);
    setPovratnaInfo(null);
    setPogresanPar(null);
    setIzabraniDesni((trenutni) => trenutni === id ? null : id);
  };

  if (loading) return <LoadingState message="Učitavanje igre spajanja…" />;
  if (error) return <ErrorState title="Ne mogu učitati spajanje" message={error} onRetry={ucitaj} />;
  if (!raspored || raspored.lijevo.length === 0 || raspored.desno.length === 0) {
    return <EmptyState title="Nema parova za spajanje" message="Ova aktivnost trenutno nema sadržaja." />;
  }

  const prikaziStavku = (id: number, strana: 'lijevo' | 'desno') => {
    const sadrzaj = sadrzaji[id];
    const veza = spojeni.find((stavka) => strana === 'lijevo'
      ? stavka.lijeviId === id : stavka.desniId === id);
    const privremenaVeza = pendingPair.current && (strana === 'lijevo'
      ? pendingPair.current.lijeviId === id : pendingPair.current.desniId === id);
    const odabran = strana === 'lijevo' ? izabraniLijevi === id : izabraniDesni === id;
    const boja = veza?.boja ?? ((odabran || privremenaVeza)
      ? bojaZaLijevi(pendingPair.current?.lijeviId ?? izabraniLijevi ?? id) : undefined);
    const slika = punaPutanjaSlike(sadrzaj?.putanjaSlike ?? null);
    const onPress = () => (strana === 'lijevo' ? izaberiLijevi(id) : izaberiDesni(id));

    return (
      <TouchableOpacity
        key={`${strana}-${id}`}
        style={[styles.tile, odabran && styles.tileSelected, veza && styles.tileMatched,
          boja ? { borderColor: boja } : null,
          pogresanPar && (strana === 'lijevo' ? pogresanPar.lijeviId === id : pogresanPar.desniId === id) && styles.tileIncorrect]}
        onPress={onPress}
        disabled={provjeraUToku || Boolean(greskaPoteza)}
        accessibilityRole="button"
        accessibilityState={{ selected: odabran || Boolean(veza), disabled: provjeraUToku || Boolean(greskaPoteza) }}
      >
        {sadrzaj?.putanjaSlike && slika ? (
          <Image
            source={{ uri: slika }}
            style={styles.image}
            resizeMode="contain"
            accessibilityLabel={sadrzaj.alternativniTekst ?? sadrzaj.tekst ?? 'Sadržaj para'}
          />
        ) : null}
        {!sadrzaj?.putanjaSlike && sadrzaj?.tekst ? <Text style={styles.tileText}>{sadrzaj.tekst}</Text> : null}
        {!sadrzaj?.tekst && !sadrzaj?.putanjaSlike ? (
          <Text style={styles.tileText}>Sadržaj {id}</Text>
        ) : null}
      </TouchableOpacity>
    );
  };

  return (
    <PozadinaIgre><ScrollView contentContainerStyle={[styles.container, { paddingTop: Math.max(insets.top + 12, 48), paddingBottom: Math.max(insets.bottom + 24, 32) }]}>
      {serverski ? <NazadNaNivo disabled={provjeraUToku} /> : null}
      <Text style={styles.title}>Spoji parove</Text>
      <Text style={styles.instruction}>Dodirni jednu karticu sa svake strane da pronađeš par.</Text>

      <View style={styles.columns}>
        <View style={styles.column}>
          {raspored.lijevo.map((id) => prikaziStavku(id, 'lijevo'))}
        </View>
        <View style={styles.column}>
          {raspored.desno.map((id) => prikaziStavku(id, 'desno'))}
        </View>
      </View>

      {greskaPoteza ? (
        <ErrorState
          title="Provjera nije uspjela"
          message={greskaPoteza}
          onRetry={() => pendingPair.current && void provjeriPar(pendingPair.current)}
        />
      ) : null}
      {povratnaInfo ? <Text style={styles.feedback} accessibilityLiveRegion="polite">{povratnaInfo}</Text> : null}
      {sviParoviZavrseni ? <Text style={styles.complete}>Bravo! Svi parovi su spojeni.</Text> : null}
      <Text style={styles.progress}>Spojeno: {spojeni.length} / {raspored.lijevo.length}</Text>
      {bodovi !== null ? <Text style={styles.progress}>{serverski ? 'Bodovi' : 'Probni bodovi'}: {bodovi} / {maksimum}</Text> : <Text style={styles.progress}>Bodovi za ovu aktivnost nisu dostupni.</Text>}
      {porukaBodova ? <Text style={styles.progress}>{porukaBodova}</Text> : null}
    </ScrollView></PozadinaIgre>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    alignItems: 'center',
    padding: 20,
    paddingTop: 48,
  },
  title: {
    color: '#285F56',
    fontFamily: 'Baloo2_700Bold',
    fontSize: 30,
    textAlign: 'center',
    backgroundColor: '#F2F58C',
    borderColor: '#EBAE75',
    borderWidth: 2,
    borderRadius: 32,
    paddingHorizontal: 28,
    paddingVertical: 4,
  },
  instruction: {
    maxWidth: 440,
    marginBottom: 20,
    color: '#5B6D69',
    fontFamily: 'Baloo2_400Regular',
    fontSize: 17,
    textAlign: 'center',
  },
  columns: {
    flexDirection: 'row',
    width: '100%',
    maxWidth: 860,
    justifyContent: 'center',
    gap: 20,
    alignSelf: 'center',
    paddingHorizontal: 4,
  },
  column: {
    width: '44%',
    maxWidth: 290,
    gap: 16,
  },
  tile: {
    height: 96,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
    backgroundColor: '#F2F58C',
    borderWidth: 3,
    borderColor: '#FCD0C5',
    borderRadius: 18,
  },
  tileIncorrect: {
    borderColor: '#E53935',
    backgroundColor: '#FFE4E1',
  },
  tileSelected: {
    backgroundColor: '#FFF6B0',
  },
  tileMatched: {
    backgroundColor: '#D8F5E8',
  },
  image: {
    width: '100%',
    height: 68,
  },
  tileText: {
    color: '#472C50',
    fontFamily: 'Baloo2_700Bold',
    fontSize: 17,
    textAlign: 'center',
  },
  feedback: {
    marginTop: 14,
    color: '#285F56',
    backgroundColor: '#FFF3AE',
    borderColor: '#EBAE75',
    borderWidth: 2,
    borderRadius: 24,
    paddingHorizontal: 16,
    paddingVertical: 6,
    fontFamily: 'Baloo2_700Bold',
    fontSize: 17,
    textAlign: 'center',
  },
  complete: {
    marginTop: 10,
    color: '#16775E',
    fontFamily: 'Baloo2_700Bold',
    fontSize: 22,
    textAlign: 'center',
  },
  progress: {
    marginTop: 10,
    marginBottom: 24,
    color: '#42665C',
    fontFamily: 'Baloo2_700Bold',
    fontSize: 16,
  },
});
