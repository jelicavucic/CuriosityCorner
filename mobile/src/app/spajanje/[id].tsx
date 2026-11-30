import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import { ApiError, apiGet, apiPost } from '@/api/client';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/async-state';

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

const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, '');

function punaPutanjaSlike(path: string | null) {
  if (!path) return undefined;
  if (/^https?:\/\//i.test(path)) return path;
  return API_BASE_URL ? `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}` : undefined;
}

export default function SpajanjeScreen() {
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const rawId = Array.isArray(params.id) ? params.id[0] : params.id;
  const activityId = Number(rawId);
  const validId = Number.isInteger(activityId) && activityId > 0;

  const [raspored, setRaspored] = useState<SpajanjeRaspored | null>(null);
  const [sadrzaji, setSadrzaji] = useState<Record<number, Sadrzaj>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [izabraniLijevi, setIzabraniLijevi] = useState<number | null>(null);
  const [izabraniDesni, setIzabraniDesni] = useState<number | null>(null);
  const [spojeni, setSpojeni] = useState<number[]>([]);
  const [provjeraUToku, setProvjeraUToku] = useState(false);
  const [povratnaInfo, setPovratnaInfo] = useState<string | null>(null);
  const [greskaPoteza, setGreskaPoteza] = useState<string | null>(null);
  const pendingPair = useRef<OdabraniPar | null>(null);

  const ucitaj = useCallback(async () => {
    if (!validId) {
      setError('Nedostaje ispravan ID aktivnosti za spajanje.');
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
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
      setSpojeni([]);
      setIzabraniLijevi(null);
      setIzabraniDesni(null);
      setPovratnaInfo(null);
      setGreskaPoteza(null);
    } catch (uzrok) {
      setError(uzrok instanceof Error ? uzrok.message : 'Učitavanje spajanja nije uspjelo.');
    } finally {
      setLoading(false);
    }
  }, [activityId, validId]);

  useEffect(() => {
    void ucitaj();
  }, [ucitaj]);

  const sviParoviZavrseni = useMemo(
    () => Boolean(raspored && raspored.lijevo.length > 0 && spojeni.length === raspored.lijevo.length),
    [raspored, spojeni.length],
  );

  const provjeriPar = useCallback(async (par: OdabraniPar) => {
    pendingPair.current = par;
    setProvjeraUToku(true);
    setGreskaPoteza(null);
    setPovratnaInfo(null);
    try {
      const rezultat = await apiPost<ProvjeraResponse>(
        `/api/aktivnosti/${activityId}/spajanje/provjera`,
        {
          idLijevogSadrzaja: par.lijeviId,
          idDesnogSadrzaja: par.desniId,
        },
      );
      if (rezultat.tacan) {
        setSpojeni((trenutni) => [...trenutni, par.lijeviId]);
        setIzabraniLijevi(null);
        setIzabraniDesni(null);
        setPovratnaInfo('Tačno! Pronašli ste par.');

        // TODO (Osoba 5): zamijeniti/dopuniti javnu provjeru trajnim potezom
        // na /api/pokusaji-aktivnosti/{idPokusajaAktivnosti}/spajanja kad ugovor bude dostupan.
      } else {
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
  }, [activityId]);

  useEffect(() => {
    if (izabraniLijevi !== null && izabraniDesni !== null && !provjeraUToku) {
      void provjeriPar({ lijeviId: izabraniLijevi, desniId: izabraniDesni });
    }
  }, [izabraniLijevi, izabraniDesni, provjeraUToku, provjeriPar]);

  const izaberiLijevi = (id: number) => {
    if (provjeraUToku || spojeni.includes(id)) return;
    setPovratnaInfo(null);
    setIzabraniLijevi(id);
  };

  const izaberiDesni = (id: number) => {
    if (provjeraUToku) return;
    setPovratnaInfo(null);
    setIzabraniDesni(id);
  };

  if (loading) return <LoadingState message="Učitavanje igre spajanja…" />;
  if (error) return <ErrorState title="Ne mogu učitati spajanje" message={error} onRetry={ucitaj} />;
  if (!raspored || raspored.lijevo.length === 0 || raspored.desno.length === 0) {
    return <EmptyState title="Nema parova za spajanje" message="Ova aktivnost trenutno nema sadržaja." />;
  }

  const prikaziStavku = (id: number, strana: 'lijevo' | 'desno') => {
    const sadrzaj = sadrzaji[id];
    const odabran = strana === 'lijevo' ? izabraniLijevi === id : izabraniDesni === id;
    const rijesen = strana === 'lijevo' && spojeni.includes(id);
    const onPress = () => (strana === 'lijevo' ? izaberiLijevi(id) : izaberiDesni(id));

    return (
      <TouchableOpacity
        key={`${strana}-${id}`}
        style={[styles.tile, odabran && styles.tileSelected, rijesen && styles.tileMatched]}
        onPress={onPress}
        disabled={provjeraUToku || rijesen}
        accessibilityRole="button"
        accessibilityState={{ selected: odabran, disabled: provjeraUToku || rijesen }}
      >
        {sadrzaj?.putanjaSlike && punaPutanjaSlike(sadrzaj.putanjaSlike) ? (
          <Image
            source={{ uri: punaPutanjaSlike(sadrzaj.putanjaSlike)! }}
            style={styles.image}
            resizeMode="contain"
            accessibilityLabel={sadrzaj.alternativniTekst ?? sadrzaj.tekst ?? 'Sadržaj para'}
          />
        ) : null}
        {sadrzaj?.tekst ? <Text style={styles.tileText}>{sadrzaj.tekst}</Text> : null}
        {!sadrzaj?.tekst && !sadrzaj?.putanjaSlike ? (
          <Text style={styles.tileText}>Sadržaj {id}</Text>
        ) : null}
      </TouchableOpacity>
    );
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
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

      {provjeraUToku ? <LoadingState message="Provjeravam par…" /> : null}
      {greskaPoteza ? (
        <ErrorState
          title="Provjera nije uspjela"
          message={greskaPoteza}
          onRetry={() => pendingPair.current && void provjeriPar(pendingPair.current)}
        />
      ) : null}
      {povratnaInfo ? <Text style={styles.feedback} accessibilityLiveRegion="polite">{povratnaInfo}</Text> : null}
      {sviParoviZavrseni ? <Text style={styles.complete}>Bravo! Spojili ste sve parove.</Text> : null}
      <Text style={styles.progress}>Spojeno: {spojeni.length} / {raspored.lijevo.length}</Text>
      {/* Trajno čuvanje pokušaja i bodova čeka API ugovor Osobe 5. */}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    alignItems: 'center',
    padding: 20,
    paddingTop: 48,
    backgroundColor: '#9ADFCD',
  },
  title: {
    color: '#F27C8D',
    fontFamily: 'Baloo2_700Bold',
    fontSize: 30,
    textAlign: 'center',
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
    maxWidth: 700,
    gap: 12,
  },
  column: {
    flex: 1,
    gap: 12,
  },
  tile: {
    minHeight: 100,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
    backgroundColor: '#F2F58C',
    borderWidth: 4,
    borderColor: '#FCD0C5',
    borderRadius: 18,
  },
  tileSelected: {
    borderColor: '#F27C8D',
    backgroundColor: '#FFF6B0',
  },
  tileMatched: {
    borderColor: '#55B89D',
    backgroundColor: '#D8F5E8',
    opacity: 0.7,
  },
  image: {
    width: '100%',
    height: 84,
  },
  tileText: {
    color: '#F27C8D',
    fontFamily: 'Baloo2_700Bold',
    fontSize: 17,
    textAlign: 'center',
  },
  feedback: {
    marginTop: 14,
    color: '#755337',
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
