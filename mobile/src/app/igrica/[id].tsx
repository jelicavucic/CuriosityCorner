import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import { apiGet, apiPost } from '@/api/client';
import { ErrorState, LoadingState } from '@/components/ui/async-state';

type Nivo = { id: number; idIgrice: number; redniBroj: number; naziv: string; bodoviZaOtkljucavanje: number };
type Aktivnost = { id: number; idNivoa: number; idTipa: number; redniBroj: number; uputstvo: string | null; brojBodova: number };
type TipAktivnosti = { id: number; oznaka: string; naziv: string };
type Igrica = { id: number; naziv: string; opis: string | null };

const brojAktivnosti = 5;

function izmijesajAktivnosti(lista: Aktivnost[]): Aktivnost[] {
  const izmijesana = [...lista];
  for (let indeks = izmijesana.length - 1; indeks > 0; indeks -= 1) {
    const nasumicniIndeks = Math.floor(Math.random() * (indeks + 1));
    [izmijesana[indeks], izmijesana[nasumicniIndeks]] = [izmijesana[nasumicniIndeks], izmijesana[indeks]];
  }
  return izmijesana;
}

export default function IgricaScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string | string[]; idIgraca?: string | string[] }>();
  const idIgrice = Number(Array.isArray(params.id) ? params.id[0] : params.id);
  const idIgraca = Number(Array.isArray(params.idIgraca) ? params.idIgraca[0] : params.idIgraca);
  const [igrica, setIgrica] = useState<Igrica | null>(null);
  const [nivoi, setNivoi] = useState<Nivo[]>([]);
  const [tipovi, setTipovi] = useState<TipAktivnosti[]>([]);
  const [odabraniNivo, setOdabraniNivo] = useState<Nivo | null>(null);
  const [aktivnosti, setAktivnosti] = useState<Aktivnost[] | null>(null);
  const [idPokusajaIgre, setIdPokusajaIgre] = useState<number | null>(null);
  const [ucitavanje, setUcitavanje] = useState(true);
  const [greska, setGreska] = useState<string | null>(null);

  useEffect(() => {
    if (!Number.isInteger(idIgrice) || idIgrice <= 0) {
      setGreska('Nedostaje ispravan ID igrice.'); setUcitavanje(false); return;
    }
    let aktivno = true;
    Promise.all([
      apiGet<Igrica>(`/api/igrice/${idIgrice}`),
      apiGet<Nivo[]>('/api/nivoi'),
      apiGet<TipAktivnosti[]>('/api/tipovi-aktivnosti'),
    ]).then(([igra, sviNivoi, sviTipovi]) => {
      if (!aktivno) return;
      setIgrica(igra);
      setNivoi(sviNivoi.filter((nivo) => nivo.idIgrice === idIgrice).sort((a, b) => a.redniBroj - b.redniBroj));
      setTipovi(sviTipovi);
    }).catch((uzrok) => {
      if (aktivno) setGreska(uzrok instanceof Error ? uzrok.message : 'Igricu nije moguće učitati.');
    }).finally(() => { if (aktivno) setUcitavanje(false); });
    return () => { aktivno = false; };
  }, [idIgrice]);

  const izaberiNivo = async (nivo: Nivo) => {
    if (!Number.isInteger(idIgraca) || idIgraca <= 0) {
      setGreska('Ovaj profil nema povezan ID igrača. Kreiraj ili izaberi profil povezan s bazom.'); return;
    }
    setUcitavanje(true); setGreska(null); setAktivnosti(null); setOdabraniNivo(nivo);
    try {
      const lista = await apiGet<Aktivnost[]>(`/api/nivoi/${nivo.id}/aktivnosti`);
      const odabraneAktivnosti = izmijesajAktivnosti(lista).slice(0, brojAktivnosti);
      const pokusaj = await apiPost<{ id: number }>('/api/pokusaji-igre', {
        idIgraca, idIgrice, idNivoa: nivo.id,
      });
      setAktivnosti(odabraneAktivnosti);
      setIdPokusajaIgre(pokusaj.id);
    } catch (uzrok) {
      setGreska(uzrok instanceof Error ? uzrok.message : 'Nivo nije moguće pokrenuti.');
    } finally { setUcitavanje(false); }
  };

  const pokreniAktivnost = async (aktivnost: Aktivnost) => {
    if (!idPokusajaIgre) return;
    setUcitavanje(true); setGreska(null);
    try {
      const tip = tipovi.find((stavka) => stavka.id === aktivnost.idTipa);
      const putanja = tip?.oznaka.toLocaleLowerCase() === 'razvrstavanje' ? '/razvrstavanje/[id]' :
        tip?.oznaka.toLocaleLowerCase() === 'spajanje' ? '/spajanje/[id]' :
        tip?.oznaka.toLocaleLowerCase() === 'pitanje' ? '/pitanje/[id]' : null;
      if (!putanja) throw new Error(`Tip aktivnosti „${tip?.naziv ?? 'nepoznat'}“ još nije podržan u mobilnoj aplikaciji.`);
      const pokusaj = await apiPost<{ id: number }>(
        `/api/pokusaji-igre/${idPokusajaIgre}/pokusaji-aktivnosti`, { idAktivnosti: aktivnost.id },
      );
      router.push({ pathname: putanja, params: {
        id: String(aktivnost.id), idPokusajaIgre: String(idPokusajaIgre),
        idPokusajaAktivnosti: String(pokusaj.id),
      } });
    } catch (uzrok) {
      setGreska(uzrok instanceof Error ? uzrok.message : 'Aktivnost nije moguće pokrenuti.');
    } finally { setUcitavanje(false); }
  };

  if (ucitavanje && !igrica) return <LoadingState message="Učitavanje igrice…" />;
  if (greska && !igrica) return <ErrorState title="Ne mogu učitati igricu" message={greska} onRetry={() => router.replace({ pathname: '/igrica/[id]', params: { id: String(idIgrice), idIgraca: String(idIgraca) } })} />;

  return <ScrollView contentContainerStyle={styles.container}>
    <Text style={styles.title}>{igrica?.naziv ?? 'Igrica'}</Text>
    {igrica?.opis ? <Text style={styles.description}>{igrica.opis}</Text> : null}
    {!odabraniNivo ? <>
      <Text style={styles.heading}>Odaberi nivo</Text>
      {nivoi.map((nivo) => <TouchableOpacity key={nivo.id} style={styles.card} onPress={() => void izaberiNivo(nivo)}>
        <Text style={styles.cardTitle}>{nivo.naziv}</Text><Text style={styles.cardText}>Nivo {nivo.redniBroj}</Text>
      </TouchableOpacity>)}
      {nivoi.length === 0 ? <Text style={styles.cardText}>Ova igrica nema nivoe.</Text> : null}
    </> : <>
      <Text style={styles.heading}>{odabraniNivo.naziv} · odaberi aktivnost</Text>
      {ucitavanje && aktivnosti === null ? <Text style={styles.cardText}>Učitavanje aktivnosti…</Text> : null}
      {greska && aktivnosti === null ? <TouchableOpacity style={styles.card} onPress={() => void izaberiNivo(odabraniNivo)}>
        <Text style={styles.cardTitle}>Pokušaj ponovo</Text>
      </TouchableOpacity> : null}
      {aktivnosti?.map((aktivnost) => {
        const tip = tipovi.find((stavka) => stavka.id === aktivnost.idTipa);
        return <TouchableOpacity key={aktivnost.id} style={styles.card} onPress={() => void pokreniAktivnost(aktivnost)}>
          <Text style={styles.cardTitle}>{tip?.naziv ?? `Aktivnost ${aktivnost.redniBroj}`}</Text>
          {aktivnost.uputstvo ? <Text style={styles.cardText}>{aktivnost.uputstvo}</Text> : null}
        </TouchableOpacity>;
      })}
      {aktivnosti?.length === 0 ? <Text style={styles.cardText}>Ovaj nivo nema aktivnosti.</Text> : null}
    </>}
    {ucitavanje ? <ActivityIndicator color="#7048E8" /> : null}
    {greska ? <Text style={styles.error}>{greska}</Text> : null}
    <View style={styles.actions}><TouchableOpacity onPress={() => router.back()}><Text style={styles.action}>Nazad</Text></TouchableOpacity></View>
  </ScrollView>;
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, alignItems: 'center', padding: 24, paddingTop: 56, gap: 14, backgroundColor: '#FFF8E8' },
  title: { color: '#472c50', fontFamily: 'Baloo2_700Bold', fontSize: 30, textAlign: 'center' },
  description: { maxWidth: 600, color: '#472c50', fontFamily: 'Baloo2_400Regular', fontSize: 17, textAlign: 'center' },
  heading: { marginTop: 18, color: '#472c50', fontFamily: 'Baloo2_700Bold', fontSize: 22, textAlign: 'center' },
  card: { width: '100%', maxWidth: 560, padding: 18, borderRadius: 18, backgroundColor: '#F2F58C', borderWidth: 2, borderColor: '#FCD0C5' },
  cardTitle: { color: '#472c50', fontFamily: 'Baloo2_700Bold', fontSize: 20, textAlign: 'center' },
  cardText: { color: '#472c50', fontFamily: 'Baloo2_400Regular', fontSize: 16, textAlign: 'center' },
  error: { color: '#9b243d', fontFamily: 'Baloo2_700Bold', textAlign: 'center' },
  actions: { padding: 12 }, action: { color: '#7048E8', fontFamily: 'Baloo2_700Bold', fontSize: 18 },
});
