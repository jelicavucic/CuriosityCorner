import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, TouchableOpacity, View, type ImageStyle } from 'react-native';

import { ApiError, apiGet, apiPost } from '@/api/client';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/async-state';

type Raspored = {
  idAktivnosti: number;
  grupe: { id: number; naziv: string; idSadrzaja: number | null }[];
  stavke: { id: number; idSadrzaja: number }[];
};
type Sadrzaj = {
  id: number;
  tekst: string | null;
  putanjaSlike: string | null;
  alternativniTekst: string | null;
};
type ProvjeraResponse = { tacan: boolean };
type Potez = { idStavke: number; idGrupe: number };

const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, '');

function punaPutanjaSlike(path: string | null) {
  if (!path) return undefined;
  if (/^https?:\/\//i.test(path)) return path;
  return API_BASE_URL ? `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}` : undefined;
}

export default function RazvrstavanjeScreen() {
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const rawId = Array.isArray(params.id) ? params.id[0] : params.id;
  const activityId = Number(rawId);
  const validId = Number.isInteger(activityId) && activityId > 0;

  const [raspored, setRaspored] = useState<Raspored | null>(null);
  const [sadrzaji, setSadrzaji] = useState<Record<number, Sadrzaj>>({});
  const [rijeseneStavke, setRijeseneStavke] = useState<number[]>([]);
  const [izabranaStavka, setIzabranaStavka] = useState<number | null>(null);
  const [izabranaGrupa, setIzabranaGrupa] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [greskaPoteza, setGreskaPoteza] = useState<string | null>(null);
  const [povratnaInfo, setPovratnaInfo] = useState<string | null>(null);
  const [provjeraUToku, setProvjeraUToku] = useState(false);
  const pendingMove = useRef<Potez | null>(null);

  const ucitaj = useCallback(async () => {
    if (!validId) {
      setError('Nedostaje ispravan ID aktivnosti za razvrstavanje.');
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const podaci = await apiGet<Raspored>(`/api/aktivnosti/${activityId}/razvrstavanje`);
      if (!Array.isArray(podaci.grupe) || !Array.isArray(podaci.stavke)) {
        throw new ApiError('Raspored razvrstavanja nema očekivani format.');
      }
      const idsSadrzaja = [...new Set([
        ...podaci.stavke.map((stavka) => stavka.idSadrzaja),
        ...podaci.grupe.map((grupa) => grupa.idSadrzaja).filter((id): id is number => id !== null),
      ])];
      const zapisi = await Promise.all(idsSadrzaja.map((id) => apiGet<Sadrzaj>(`/api/sadrzaji/${id}`)));
      setRaspored(podaci);
      setSadrzaji(Object.fromEntries(zapisi.map((zapis) => [zapis.id, zapis])));
      setRijeseneStavke([]);
      setIzabranaStavka(null);
      setIzabranaGrupa(null);
      setPovratnaInfo(null);
      setGreskaPoteza(null);
    } catch (uzrok) {
      setError(uzrok instanceof Error ? uzrok.message : 'Učitavanje razvrstavanja nije uspjelo.');
    } finally {
      setLoading(false);
    }
  }, [activityId, validId]);

  useEffect(() => {
    void ucitaj();
  }, [ucitaj]);

  const sviRijeseni = useMemo(
    () => Boolean(raspored && raspored.stavke.length > 0 && rijeseneStavke.length === raspored.stavke.length),
    [raspored, rijeseneStavke.length],
  );

  const provjeriRazvrstavanje = useCallback(async (potez: Potez) => {
    pendingMove.current = potez;
    setProvjeraUToku(true);
    setGreskaPoteza(null);
    setPovratnaInfo(null);
    try {
      const rezultat = await apiPost<ProvjeraResponse>(
        `/api/aktivnosti/${activityId}/razvrstavanje/provjera`,
        potez,
      );
      if (rezultat.tacan) {
        setRijeseneStavke((trenutne) => trenutne.includes(potez.idStavke)
          ? trenutne
          : [...trenutne, potez.idStavke]);
        setIzabranaStavka(null);
        setIzabranaGrupa(null);
        setPovratnaInfo('Tačno! Stavka pripada ovoj grupi.');
      } else {
        setPovratnaInfo('Ova stavka ne pripada izabranoj grupi. Pokušaj ponovo.');
      }
      pendingMove.current = null;
    } catch (uzrok) {
      setGreskaPoteza(uzrok instanceof Error ? uzrok.message : 'Provjera razvrstavanja nije uspjela.');
    } finally {
      setProvjeraUToku(false);
    }
  }, [activityId]);

  if (loading) return <LoadingState message="Učitavanje razvrstavanja…" />;
  if (error) return <ErrorState title="Ne mogu učitati razvrstavanje" message={error} onRetry={ucitaj} />;
  if (!raspored || raspored.grupe.length === 0 || raspored.stavke.length === 0) {
    return <EmptyState title="Nema stavki za razvrstavanje" message="Ova aktivnost trenutno nema sadržaja." />;
  }

  const prikaziSadrzaj = (id: number, stilSlike: ImageStyle) => {
    const sadrzaj = sadrzaji[id];
    const imageUri = punaPutanjaSlike(sadrzaj?.putanjaSlike ?? null);
    return (
      <>
        {imageUri ? (
          <Image
            source={{ uri: imageUri }}
            style={stilSlike}
            resizeMode="contain"
            accessibilityLabel={sadrzaj?.alternativniTekst ?? sadrzaj?.tekst ?? 'Sadržaj'}
          />
        ) : null}
        {sadrzaj?.tekst ? <Text style={styles.tileText}>{sadrzaj.tekst}</Text> : null}
        {!sadrzaj?.tekst && !imageUri ? <Text style={styles.tileText}>Sadržaj {id}</Text> : null}
      </>
    );
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>Razvrstaj stavke</Text>
      <Text style={styles.instruction}>Izaberi stavku, zatim grupu kojoj pripada i provjeri odgovor.</Text>

      <Text style={styles.sectionTitle}>Stavke</Text>
      <View style={styles.items}>
        {raspored.stavke.map((stavka) => {
          const rijesena = rijeseneStavke.includes(stavka.id);
          const odabrana = izabranaStavka === stavka.id;
          return (
            <TouchableOpacity
              key={stavka.id}
              style={[styles.itemTile, odabrana && styles.tileSelected, rijesena && styles.tileMatched]}
              onPress={() => {
                setIzabranaStavka(stavka.id);
                setPovratnaInfo(null);
                setGreskaPoteza(null);
              }}
              disabled={provjeraUToku || rijesena}
              accessibilityRole="button"
              accessibilityState={{ selected: odabrana, disabled: provjeraUToku || rijesena }}
            >
              {prikaziSadrzaj(stavka.idSadrzaja, styles.itemImage)}
              {rijesena ? <Text style={styles.checkmark}>✓</Text> : null}
            </TouchableOpacity>
          );
        })}
      </View>

      <Text style={styles.sectionTitle}>Grupe</Text>
      <View style={styles.groups}>
        {raspored.grupe.map((grupa) => {
          const odabrana = izabranaGrupa === grupa.id;
          return (
            <TouchableOpacity
              key={grupa.id}
              style={[styles.groupTile, odabrana && styles.tileSelected]}
              onPress={() => {
                setIzabranaGrupa(grupa.id);
                setPovratnaInfo(null);
                setGreskaPoteza(null);
              }}
              disabled={provjeraUToku}
              accessibilityRole="button"
              accessibilityState={{ selected: odabrana, disabled: provjeraUToku }}
            >
              {grupa.idSadrzaja !== null ? prikaziSadrzaj(grupa.idSadrzaja, styles.groupImage) : null}
              <Text style={styles.groupName}>{grupa.naziv}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <TouchableOpacity
        style={[styles.submitButton, (!izabranaStavka || !izabranaGrupa || provjeraUToku) && styles.submitDisabled]}
        onPress={() => {
          if (izabranaStavka !== null && izabranaGrupa !== null) {
            void provjeriRazvrstavanje({ idStavke: izabranaStavka, idGrupe: izabranaGrupa });
          }
        }}
        disabled={izabranaStavka === null || izabranaGrupa === null || provjeraUToku}
        accessibilityRole="button"
      >
        <Text style={styles.submitText}>Provjeri</Text>
      </TouchableOpacity>

      {provjeraUToku ? <LoadingState message="Provjeravam odgovor…" /> : null}
      {greskaPoteza ? (
        <ErrorState
          title="Provjera nije uspjela"
          message={greskaPoteza}
          onRetry={() => pendingMove.current && void provjeriRazvrstavanje(pendingMove.current)}
        />
      ) : null}
      {povratnaInfo ? <Text style={styles.feedback} accessibilityLiveRegion="polite">{povratnaInfo}</Text> : null}
      {sviRijeseni ? <Text style={styles.complete}>Bravo! Razvrstao/la si sve stavke.</Text> : null}
      <Text style={styles.progress}>Razvrstano: {rijeseneStavke.length} / {raspored.stavke.length}</Text>
      {/* TODO (Osoba 5): povezati trajno čuvanje pokušaja i dodjelu bodova kada API ugovor bude dostupan. */}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, alignItems: 'center', padding: 20, paddingTop: 48, backgroundColor: '#9ADFCD' },
  title: { color: '#F27C8D', fontFamily: 'Baloo2_700Bold', fontSize: 30, textAlign: 'center' },
  instruction: { maxWidth: 440, marginBottom: 20, color: '#5B6D69', fontFamily: 'Baloo2_400Regular', fontSize: 17, textAlign: 'center' },
  sectionTitle: { alignSelf: 'flex-start', width: '100%', maxWidth: 700, marginTop: 8, marginBottom: 10, color: '#42665C', fontFamily: 'Baloo2_700Bold', fontSize: 21 },
  items: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', width: '100%', maxWidth: 700, gap: 12 },
  itemTile: { position: 'relative', width: '47%', minHeight: 110, alignItems: 'center', justifyContent: 'center', padding: 12, backgroundColor: '#F2F58C', borderWidth: 4, borderColor: '#FCD0C5', borderRadius: 18 },
  groups: { width: '100%', maxWidth: 700, gap: 12 },
  groupTile: { minHeight: 92, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 14, padding: 12, backgroundColor: '#F2F58C', borderWidth: 4, borderColor: '#FCD0C5', borderRadius: 18 },
  tileSelected: { borderColor: '#F27C8D', backgroundColor: '#FFF6B0' },
  tileMatched: { borderColor: '#55B89D', backgroundColor: '#D8F5E8', opacity: 0.72 },
  itemImage: { width: '100%', height: 88 },
  groupImage: { width: 64, height: 64 },
  tileText: { color: '#F27C8D', fontFamily: 'Baloo2_700Bold', fontSize: 17, textAlign: 'center' },
  groupName: { flexShrink: 1, color: '#F27C8D', fontFamily: 'Baloo2_700Bold', fontSize: 19, textAlign: 'center' },
  checkmark: { position: 'absolute', top: 2, right: 8, color: '#16775E', fontSize: 22, fontWeight: 'bold' },
  submitButton: { minWidth: 180, marginTop: 20, paddingVertical: 12, paddingHorizontal: 28, backgroundColor: '#F27C8D', borderRadius: 24 },
  submitDisabled: { opacity: 0.45 },
  submitText: { color: '#FFFFFF', fontFamily: 'Baloo2_700Bold', fontSize: 18, textAlign: 'center' },
  feedback: { marginTop: 14, color: '#755337', fontFamily: 'Baloo2_700Bold', fontSize: 17, textAlign: 'center' },
  complete: { marginTop: 10, color: '#16775E', fontFamily: 'Baloo2_700Bold', fontSize: 22, textAlign: 'center' },
  progress: { marginTop: 10, marginBottom: 24, color: '#42665C', fontFamily: 'Baloo2_700Bold', fontSize: 16 },
});
