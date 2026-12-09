import type { ComponentRef } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  Animated,
  Image,
  PanResponder,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type ImageStyle,
  useWindowDimensions,
} from 'react-native';

import { ApiError, apiGet, apiPost } from '@/api/client';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/async-state';
import { izracunajBodove, procitajMaksimum, useSacuvajProbniRezultat } from '@/lib/probni-bodovi';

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
type DodijeljenaStavka = Potez;
type ZonaIspustanja = { x: number; y: number; width: number; height: number };

const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, '');

function punaPutanjaSlike(path: string | null) {
  if (!path) return undefined;
  if (/^https?:\/\//i.test(path)) return path;
  return API_BASE_URL ? `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}` : undefined;
}

type DraggableStavkaProps = {
  id: number;
  disabled: boolean;
  width: number;
  minHeight: number;
  children: ReactNode;
  onDragStart: (id: number) => void;
  onDragMove: (x: number, y: number) => void;
  onDrop: (id: number, x: number, y: number) => void;
  onDragCancel: () => void;
};

function DraggableStavka({ id, disabled, width, minHeight, children, onDragStart, onDragMove, onDrop, onDragCancel }: DraggableStavkaProps) {
  const pomak = useRef(new Animated.ValueXY()).current;
  const [prevlaciSe, setPrevlaciSe] = useState(false);
  const panResponder = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => false,
    onMoveShouldSetPanResponder: (_event, gesture) => !disabled
      && Math.abs(gesture.dx) + Math.abs(gesture.dy) > 7,
    onPanResponderGrant: () => {
      setPrevlaciSe(true);
      onDragStart(id);
    },
    onPanResponderMove: (_event, gesture) => {
      pomak.setValue({ x: gesture.dx, y: gesture.dy });
      onDragMove(gesture.moveX, gesture.moveY);
    },
    onPanResponderRelease: (_event, gesture) => {
      setPrevlaciSe(false);
      onDrop(id, gesture.moveX, gesture.moveY);
      Animated.spring(pomak, {
        toValue: { x: 0, y: 0 },
        useNativeDriver: true,
        speed: 20,
        bounciness: 4,
      }).start();
    },
    onPanResponderTerminate: () => {
      setPrevlaciSe(false);
      onDragCancel();
      Animated.spring(pomak, { toValue: { x: 0, y: 0 }, useNativeDriver: true }).start();
    },
  }), [disabled, onDragCancel, onDragMove, onDragStart, onDrop, pomak]);

  return (
    <Animated.View
      {...panResponder.panHandlers}
      style={[styles.itemTile, prevlaciSe && styles.itemTileDragging, { width, minHeight, transform: pomak.getTranslateTransform() }]}
      accessible
      accessibilityRole="button"
      accessibilityLabel={`Stavka ${id}; prevuci je do grupe`}
      accessibilityState={{ disabled }}
    >
      {children}
    </Animated.View>
  );
}

export default function RazvrstavanjeScreen() {
  const { width: screenWidth } = useWindowDimensions();
  const params = useLocalSearchParams<{ id?: string | string[]; bodovi?: string | string[] }>();
  const rawId = Array.isArray(params.id) ? params.id[0] : params.id;
  const activityId = Number(rawId);
  const validId = Number.isInteger(activityId) && activityId > 0;

  const [raspored, setRaspored] = useState<Raspored | null>(null);
  const [sadrzaji, setSadrzaji] = useState<Record<number, Sadrzaj>>({});
  const [dodijeljeneStavke, setDodijeljeneStavke] = useState<DodijeljenaStavka[]>([]);
  const [draggingItemId, setDraggingItemId] = useState<number | null>(null);
  const [hoveredGroupId, setHoveredGroupId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [greskaPoteza, setGreskaPoteza] = useState<string | null>(null);
  const [povratnaInfo, setPovratnaInfo] = useState<string | null>(null);
  const [provjeraUToku, setProvjeraUToku] = useState(false);
  const [greske, setGreske] = useState(0);
  const itemWidth = Math.min(360, Math.max(100, (Math.min(760, screenWidth - 40) - 12) / 2));
  const itemImageSize = Math.max(76, Math.min(140, itemWidth - 30));
  const itemImageStyle: ImageStyle = { width: itemImageSize, height: itemImageSize };
  const grupaRefs = useRef<Record<number, ComponentRef<typeof View> | null>>({});
  const zoneRef = useRef<Record<number, ZonaIspustanja>>({});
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
      setDodijeljeneStavke([]);
      setGreske(0);
      setPovratnaInfo(null);
      setGreskaPoteza(null);
      pendingMove.current = null;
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
    () => Boolean(raspored && raspored.stavke.length > 0 && dodijeljeneStavke.length === raspored.stavke.length),
    [raspored, dodijeljeneStavke.length],
  );
  const maksimum = procitajMaksimum(params.bodovi);
  const bodovi = maksimum === null ? null : izracunajBodove(maksimum, dodijeljeneStavke.length, raspored?.stavke.length ?? 0, greske);
  const porukaBodova = useSacuvajProbniRezultat('razvrstavanje', activityId, bodovi, sviRijeseni);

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
        setDodijeljeneStavke((trenutne) => trenutne.some((stavka) => stavka.idStavke === potez.idStavke)
          ? trenutne
          : [...trenutne, potez]);
        setPovratnaInfo('Tačno! Stavka je razvrstana.');
      } else {
        setGreske(broj => broj + 1);
        setPovratnaInfo('Ova stavka ne pripada toj grupi. Pokušaj ponovo.');
      }
      pendingMove.current = null;
    } catch (uzrok) {
      setGreskaPoteza(uzrok instanceof Error ? uzrok.message : 'Provjera razvrstavanja nije uspjela.');
    } finally {
      setProvjeraUToku(false);
    }
  }, [activityId]);

  const izmjeriZone = useCallback(async () => {
    if (!raspored) return;
    const parovi = await Promise.all(raspored.grupe.map(async (grupa) => {
      const ref = grupaRefs.current[grupa.id];
      if (!ref) return null;
      const zona = await new Promise<ZonaIspustanja>((resolve) => {
        ref.measureInWindow((x, y, width, height) => resolve({ x, y, width, height }));
      });
      return [grupa.id, zona] as const;
    }));
    zoneRef.current = Object.fromEntries(parovi.filter((par): par is readonly [number, ZonaIspustanja] => par !== null));
  }, [raspored]);

  const ciljZaTacku = useCallback((x: number, y: number) => {
    const pogodjena = Object.entries(zoneRef.current).find(([, zona]) =>
      x >= zona.x && x <= zona.x + zona.width && y >= zona.y && y <= zona.y + zona.height);
    return pogodjena ? Number(pogodjena[0]) : null;
  }, []);

  const pocniPrevacenje = useCallback((idStavke: number) => {
    setDraggingItemId(idStavke);
    setPovratnaInfo(null);
    setGreskaPoteza(null);
    setHoveredGroupId(null);
    void izmjeriZone();
  }, [izmjeriZone]);

  const prekiniPrevacenje = useCallback(() => {
    setDraggingItemId(null);
    setHoveredGroupId(null);
  }, []);

  const pomjeriStavku = useCallback((_x: number, _y: number) => {
    // Zone su izmjerene na početku poteza; tokom prevlačenja osvježavamo samo isticanje cilja.
    setHoveredGroupId((trenutna) => {
      const pogodjena = ciljZaTacku(_x, _y);
      return trenutna === pogodjena ? trenutna : pogodjena;
    });
  }, [ciljZaTacku]);

  const ispustiStavku = useCallback(async (idStavke: number, x: number, y: number) => {
    await izmjeriZone();
    const idGrupe = ciljZaTacku(x, y);
    setHoveredGroupId(null);
    setDraggingItemId(null);
    if (idGrupe !== null && !provjeraUToku) {
      void provjeriRazvrstavanje({ idStavke, idGrupe });
    }
  }, [ciljZaTacku, izmjeriZone, provjeraUToku, provjeriRazvrstavanje]);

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
      <Text style={styles.instruction}>Prevuci svaku stavku u grupu kojoj pripada.</Text>

      <Text style={styles.sectionTitle}>Stavke — prevuci do grupe</Text>
      <View style={[styles.items, draggingItemId !== null && styles.itemsDragging]}>
        {raspored.stavke.filter((stavka) => !dodijeljeneStavke.some((gotova) => gotova.idStavke === stavka.id))
          .map((stavka) => (
            <DraggableStavka
              key={stavka.id}
              id={stavka.id}
              disabled={provjeraUToku || Boolean(greskaPoteza)}
              width={itemWidth}
              minHeight={itemImageSize + 56}
              onDragStart={pocniPrevacenje}
              onDragMove={pomjeriStavku}
              onDrop={ispustiStavku}
              onDragCancel={prekiniPrevacenje}
            >
              {prikaziSadrzaj(stavka.idSadrzaja, itemImageStyle)}
            </DraggableStavka>
          ))}
      </View>

      <Text style={styles.sectionTitle}>Grupe</Text>
      <View style={styles.groups}>
        {raspored.grupe.map((grupa) => {
          const stavkeGrupe = dodijeljeneStavke.filter((stavka) => stavka.idGrupe === grupa.id);
          return (
            <View
              key={grupa.id}
              ref={(ref) => { grupaRefs.current[grupa.id] = ref; }}
              style={[styles.groupTile, hoveredGroupId === grupa.id && styles.groupTileHovered]}
            >
              <View style={styles.groupHeader}>
                {grupa.idSadrzaja !== null ? prikaziSadrzaj(grupa.idSadrzaja, styles.groupImage) : null}
                <Text style={styles.groupName}>{grupa.naziv}</Text>
              </View>
              {stavkeGrupe.length > 0 ? (
                <View style={styles.assignedItems}>
                  {stavkeGrupe.map((stavka) => {
                    const sadrzajId = raspored.stavke.find((stavkaRasporeda) => stavkaRasporeda.id === stavka.idStavke)?.idSadrzaja;
                    return sadrzajId === undefined ? null : (
                      <View key={stavka.idStavke} style={styles.assignedItem}>
                        {prikaziSadrzaj(sadrzajId, styles.assignedImage)}
                      </View>
                    );
                  })}
                </View>
              ) : (
                <Text style={styles.dropHint}>Spusti stavku ovdje</Text>
              )}
            </View>
          );
        })}
      </View>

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
      <Text style={styles.progress}>Razvrstano: {dodijeljeneStavke.length} / {raspored.stavke.length}</Text>
      {bodovi !== null ? <Text style={styles.progress}>Probni bodovi: {bodovi} / {maksimum}</Text> : <Text style={styles.progress}>Bodovi za ovu aktivnost nisu dostupni.</Text>}
      {porukaBodova ? <Text style={styles.progress}>{porukaBodova}</Text> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, alignItems: 'center', padding: 20, paddingTop: 48, backgroundColor: '#9ADFCD' },
  title: { color: '#F27C8D', fontFamily: 'Baloo2_700Bold', fontSize: 30, textAlign: 'center' },
  instruction: { maxWidth: 500, marginBottom: 20, color: '#244D43', fontFamily: 'Baloo2_400Regular', fontSize: 17, textAlign: 'center' },
  sectionTitle: { alignSelf: 'flex-start', width: '100%', maxWidth: 760, marginTop: 8, marginBottom: 10, color: '#244D43', fontFamily: 'Baloo2_700Bold', fontSize: 21 },
  items: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', width: '100%', maxWidth: 760, gap: 12 },
  itemsDragging: { zIndex: 10, elevation: 10 },
  itemTile: { alignItems: 'center', justifyContent: 'center', padding: 12, backgroundColor: '#F2F58C', borderWidth: 3, borderColor: '#EBAE75', borderRadius: 18 },
  itemTileDragging: { zIndex: 10, elevation: 8, borderColor: '#7048E8', backgroundColor: '#FFF6B0', shadowColor: '#263B35', shadowOpacity: 0.25, shadowRadius: 10, shadowOffset: { width: 0, height: 5 } },
  groups: { width: '100%', maxWidth: 760, flexDirection: 'row', alignItems: 'stretch', gap: 12 },
  groupTile: { flex: 1, minWidth: 0, minHeight: 150, padding: 12, backgroundColor: '#F7FFF6', borderWidth: 3, borderColor: '#4B8E72', borderRadius: 20, gap: 12 },
  groupTileHovered: { borderColor: '#7048E8', borderWidth: 5, backgroundColor: '#F1ECFF', transform: [{ scale: 1.015 }] },
  groupHeader: { minHeight: 74, flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 6 },
  groupImage: { width: 44, height: 44 },
  groupName: { flexShrink: 1, color: '#193D34', fontFamily: 'Baloo2_700Bold', fontSize: 20, textAlign: 'center' },
  dropHint: { color: '#55756B', fontFamily: 'Baloo2_400Regular', fontSize: 15, textAlign: 'center' },
  assignedItems: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
  assignedItem: { minWidth: 72, minHeight: 64, alignItems: 'center', justifyContent: 'center', padding: 6, backgroundColor: '#D8F5E8', borderWidth: 2, borderColor: '#399779', borderRadius: 12 },
  assignedImage: { width: 72, height: 58 },
  tileText: { color: '#244D43', fontFamily: 'Baloo2_700Bold', fontSize: 17, textAlign: 'center' },
  feedback: { marginTop: 14, color: '#244D43', fontFamily: 'Baloo2_700Bold', fontSize: 17, textAlign: 'center' },
  complete: { marginTop: 10, color: '#16775E', fontFamily: 'Baloo2_700Bold', fontSize: 22, textAlign: 'center' },
  progress: { marginTop: 10, marginBottom: 24, color: '#244D43', fontFamily: 'Baloo2_700Bold', fontSize: 16 },
});
