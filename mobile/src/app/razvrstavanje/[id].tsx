import type { ComponentRef } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  Animated,
  Image,
  LayoutAnimation,
  PanResponder,
  Platform,
  UIManager,
  StyleSheet,
  Text,
  View,
  type ImageStyle,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ApiError, apiGet, apiPost } from '@/api/client';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/async-state';
import { izracunajBodove, procitajMaksimum, useSacuvajProbniRezultat } from '@/lib/probni-bodovi';
import { noviUUID } from '@/api/igre-api';
import { posaljiPotez, stanjePoteza } from '@/api/potezi-nivoa';
import { PozadinaIgre } from '@/components/pozadina-igre';
import { NazadNaNivo } from '@/components/nazad-na-nivo';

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
  invalid: boolean;
  children: ReactNode;
  onDragStart: (id: number) => void;
  onDragMove: (x: number, y: number) => void;
  onDrop: (id: number, x: number, y: number) => Promise<boolean>;
  onDragCancel: () => void;
};

function DraggableStavka({ id, disabled, width, minHeight, invalid, children, onDragStart, onDragMove, onDrop, onDragCancel }: DraggableStavkaProps) {
  const pomak = useRef(new Animated.ValueXY()).current;
  const [prevlaciSe, setPrevlaciSe] = useState(false);
  const panResponder = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => false,
    onMoveShouldSetPanResponderCapture: (_event, gesture) => !disabled
      && Math.abs(gesture.dx) + Math.abs(gesture.dy) > 7,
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
      void onDrop(id, gesture.moveX, gesture.moveY).catch(() => false).then((tacno) => {
        if (!tacno) {
          setPrevlaciSe(false);
          Animated.spring(pomak, {
            toValue: { x: 0, y: 0 },
            useNativeDriver: true,
            speed: 20,
            bounciness: 4,
          }).start();
        }
      });
    },
    onPanResponderTerminationRequest: () => false,
    onShouldBlockNativeResponder: () => true,
    onPanResponderTerminate: () => {
      setPrevlaciSe(false);
      onDragCancel();
      Animated.spring(pomak, { toValue: { x: 0, y: 0 }, useNativeDriver: true }).start();
    },
  }), [disabled, onDragCancel, onDragMove, onDragStart, onDrop, pomak]);

  return (
    <Animated.View
      {...panResponder.panHandlers}
      style={[styles.itemTile, prevlaciSe && styles.itemTileDragging, invalid && styles.itemTileIncorrect, { width, minHeight, transform: pomak.getTranslateTransform() }]}
      accessible
      accessibilityRole="button"
      accessibilityLabel={`Stavka ${id}; prevuci je do grupe`}
      accessibilityState={{ disabled }}
    >
      {children}
    </Animated.View>
  );
}

function DodanaStavka({ children }: { children: ReactNode }) {
  const pojavljivanje = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const animacija = Animated.timing(pojavljivanje, { toValue: 1, duration: 220, useNativeDriver: true });
    animacija.start();
    return () => animacija.stop();
  }, [pojavljivanje]);
  return <Animated.View style={[styles.assignedItem, { opacity: pojavljivanje, transform: [{ scale: pojavljivanje.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] }) }] }]}>{children}</Animated.View>;
}

export default function RazvrstavanjeScreen() {
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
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

  const [raspored, setRaspored] = useState<Raspored | null>(null);
  const [sadrzaji, setSadrzaji] = useState<Record<number, Sadrzaj>>({});
  const [dodijeljeneStavke, setDodijeljeneStavke] = useState<DodijeljenaStavka[]>([]);
  const [draggingItemId, setDraggingItemId] = useState<number | null>(null);
  const [wrongItemId, setWrongItemId] = useState<number | null>(null);
  const [hoveredGroupId, setHoveredGroupId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [greskaPoteza, setGreskaPoteza] = useState<string | null>(null);
  const [povratnaInfo, setPovratnaInfo] = useState<string | null>(null);
  const [provjeraUToku, setProvjeraUToku] = useState(false);
  const [greske, setGreske] = useState(0);
  const itemWidth = Math.min(112, Math.max(76, (screenWidth - 56) / 3));
  const brojKolonaStavki = Math.max(1, Math.floor((screenWidth - 24 + 8) / (itemWidth + 8)));
  const brojRedovaStavki = Math.max(1, Math.ceil((raspored?.stavke.length ?? 1) / brojKolonaStavki));
  const prostorZaStavke = screenHeight - insets.top - insets.bottom - 260 - (brojRedovaStavki - 1) * 8;
  const itemImageSize = Math.min(72, Math.max(28, Math.floor(prostorZaStavke / brojRedovaStavki) - 24));
  const itemImageStyle: ImageStyle = { width: itemImageSize, height: itemImageSize };
  const grupaRefs = useRef<Record<number, ComponentRef<typeof View> | null>>({});
  const zoneRef = useRef<Record<number, ZonaIspustanja>>({});
  const pendingMove = useRef<Potez | null>(null);
  useEffect(() => {
    if (Platform.OS === 'android') UIManager.setLayoutAnimationEnabledExperimental?.(true);
  }, []);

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
      if (serverski) {
        if (!idPokusaja || !/^\d+$/.test(idPokusaja)) throw new Error('Pokušaj nije ispravan.');
        const stanje = await stanjePoteza(idPokusaja);
        const potezi = stanje.potezi.filter(p => p.vrsta === 'razvrstavanje-stavka');
        setDodijeljeneStavke(potezi.filter(p => p.tacno).map(p => {
          const [idStavke, idGrupe] = p.sadrzaj.split(':').map(Number);
          return { idStavke, idGrupe };
        }));
        setServerskiBodovi(stanje.osvojeniBodovi);
        setGreske(potezi.filter(p => !p.tacno).length);
      } else { setDodijeljeneStavke([]); setGreske(0); }
      setPovratnaInfo(null);
      setGreskaPoteza(null);
      pendingMove.current = null;
    } catch (uzrok) {
      setError(uzrok instanceof Error ? uzrok.message : 'Učitavanje razvrstavanja nije uspjelo.');
    } finally {
      setLoading(false);
    }
  }, [activityId, validId, serverski, idPokusaja]);

  useEffect(() => {
    void ucitaj();
  }, [ucitaj]);

  const sviRijeseni = useMemo(
    () => Boolean(raspored && raspored.stavke.length > 0 && dodijeljeneStavke.length === raspored.stavke.length),
    [raspored, dodijeljeneStavke.length],
  );
  const maksimum = procitajMaksimum(params.bodovi);
  const bodovi = serverski ? serverskiBodovi : maksimum === null ? null : izracunajBodove(maksimum, dodijeljeneStavke.length, raspored?.stavke.length ?? 0, greske);
  const porukaBodova = useSacuvajProbniRezultat('razvrstavanje', activityId, bodovi, !serverski && sviRijeseni);
  useEffect(() => {
    if (!serverski || !sviRijeseni) return;
    const timer = setTimeout(() => { if (router.canGoBack()) router.back(); }, 2200);
    return () => clearTimeout(timer);
  }, [serverski, sviRijeseni, router]);

  const provjeriRazvrstavanje = useCallback(async (potez: Potez) => {
    pendingMove.current = potez;
    setProvjeraUToku(true);
    setGreskaPoteza(null);
    setPovratnaInfo(null);
    try {
      let rezultat: ProvjeraResponse;
      if (serverski) {
        if (!idPokusaja) throw new Error('Pokušaj nije ispravan.');
        const kljuc = `${potez.idStavke}:${potez.idGrupe}`;
        if (zahtjev.current?.kljuc !== kljuc) zahtjev.current = { kljuc, id: noviUUID() };
        const odgovor = await posaljiPotez(idPokusaja, 'razvrstavanje', { idZahtjeva: zahtjev.current.id, ...potez });
        rezultat = { tacan: odgovor.tacno }; setServerskiBodovi(odgovor.osvojeniBodovi); zahtjev.current = null;
      } else rezultat = await apiPost<ProvjeraResponse>(
        `/api/aktivnosti/${activityId}/razvrstavanje/provjera`,
        potez,
      );
      if (rezultat.tacan) {
        setWrongItemId(null);
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
        setDodijeljeneStavke((trenutne) => trenutne.some((stavka) => stavka.idStavke === potez.idStavke)
          ? trenutne
          : [...trenutne, potez]);
        setPovratnaInfo('Tačno! Stavka je razvrstana.');
      } else {
        setGreske(broj => broj + 1);
        setWrongItemId(potez.idStavke);
        setTimeout(() => setWrongItemId((trenutni) => trenutni === potez.idStavke ? null : trenutni), 700);
        setPovratnaInfo('Ova stavka ne pripada toj grupi. Pokušaj ponovo.');
      }
      pendingMove.current = null;
      return rezultat.tacan;
    } catch (uzrok) {
      setGreskaPoteza(uzrok instanceof Error ? uzrok.message : 'Provjera razvrstavanja nije uspjela.');
      return false;
    } finally {
      setProvjeraUToku(false);
    }
  }, [activityId, serverski, idPokusaja]);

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
      return provjeriRazvrstavanje({ idStavke, idGrupe });
    }
    return false;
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
        {sadrzaj?.tekst ? <Text numberOfLines={2} style={styles.tileText}>{sadrzaj.tekst}</Text> : null}
        {!sadrzaj?.tekst && !imageUri ? <Text style={styles.tileText}>Sadržaj {id}</Text> : null}
      </>
    );
  };

  return (
    <PozadinaIgre><View style={[styles.container, { paddingTop: Math.max(insets.top, 16), paddingBottom: Math.max(insets.bottom, 12) }]}>
      {serverski ? <NazadNaNivo disabled={provjeraUToku || draggingItemId !== null} /> : null}
      <Text style={styles.title}>Razvrstaj stavke</Text>
      <Text style={styles.instruction}>Prevuci sličice u grupu kojoj pripadaju.</Text>

      <View style={styles.boardArea}>
      <View style={styles.board}>
        {raspored.grupe.map((grupa) => {
          const stavkeGrupe = dodijeljeneStavke.filter((stavka) => stavka.idGrupe === grupa.id);
          return (
            <View
              key={grupa.id}
              ref={(ref) => { grupaRefs.current[grupa.id] = ref; }}
              style={[styles.groupTile, { width: Math.min(220, (screenWidth - 48) / 2) }, hoveredGroupId === grupa.id && styles.groupTileHovered]}
            >
              <View style={styles.groupHeader}>
                {grupa.idSadrzaja !== null ? prikaziSadrzaj(grupa.idSadrzaja, styles.groupImage) : null}
                <Text style={styles.groupName} numberOfLines={2}>{grupa.naziv}</Text>
              </View>
              {stavkeGrupe.length > 0 ? (
                <View style={styles.assignedItems}>
                  {stavkeGrupe.map((stavka) => {
                    const sadrzajId = raspored.stavke.find((stavkaRasporeda) => stavkaRasporeda.id === stavka.idStavke)?.idSadrzaja;
                    return sadrzajId === undefined ? null : (
                      <DodanaStavka key={stavka.idStavke}>
                        {sadrzaji[sadrzajId]?.putanjaSlike ? <Image source={{ uri: punaPutanjaSlike(sadrzaji[sadrzajId].putanjaSlike) }} style={styles.assignedImage} resizeMode="contain" accessibilityLabel={sadrzaji[sadrzajId].alternativniTekst ?? sadrzaji[sadrzajId].tekst ?? 'Stavka'} /> : prikaziSadrzaj(sadrzajId, styles.assignedImage)}
                      </DodanaStavka>
                    );
                  })}
                </View>
              ) : (
                <Text style={styles.dropHint}>Spusti stavku ovdje</Text>
              )}
            </View>
          );
        })}
        {raspored.stavke.map((stavka) => dodijeljeneStavke.some((gotova) => gotova.idStavke === stavka.id) ? (
            <View key={stavka.id} pointerEvents="none" style={{ width: itemWidth, height: itemImageSize + 24 }} />
          ) : (
            <DraggableStavka
              key={stavka.id}
              id={stavka.id}
              disabled={provjeraUToku || Boolean(greskaPoteza)}
              invalid={wrongItemId === stavka.id}
              width={itemWidth}
              minHeight={itemImageSize + 24}
              onDragStart={pocniPrevacenje}
              onDragMove={pomjeriStavku}
              onDrop={ispustiStavku}
              onDragCancel={prekiniPrevacenje}
            >
              {prikaziSadrzaj(stavka.idSadrzaja, itemImageStyle)}
            </DraggableStavka>
          ))}
      </View>

      <View style={styles.feedbackArea}>
      {greskaPoteza ? (
        <ErrorState
          title="Provjera nije uspjela"
          message={greskaPoteza}
          onRetry={() => pendingMove.current && void provjeriRazvrstavanje(pendingMove.current)}
        />
      ) : null}
      {povratnaInfo ? <Text style={styles.feedback} accessibilityLiveRegion="polite">{povratnaInfo}</Text> : null}
      {sviRijeseni ? <Text style={styles.complete}>Bravo! Sve stavke su razvrstane.</Text> : null}
      </View>
      </View>
      <View style={styles.footer}>
      <Text style={styles.progress}>Razvrstano: {dodijeljeneStavke.length} / {raspored.stavke.length}</Text>
      {bodovi !== null ? <Text style={styles.progress}>{serverski ? 'Bodovi' : 'Probni bodovi'}: {bodovi} / {maksimum}</Text> : <Text style={styles.progress}>Bodovi za ovu aktivnost nisu dostupni.</Text>}
      {porukaBodova ? <Text style={styles.progress}>{porukaBodova}</Text> : null}
      </View>
    </View></PozadinaIgre>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', paddingHorizontal: 12 },
  title: { color: '#285F56', fontFamily: 'Baloo2_700Bold', fontSize: 25, textAlign: 'center', backgroundColor: '#F2F58C', borderColor: '#EBAE75', borderWidth: 2, borderRadius: 30, paddingHorizontal: 20 },
  instruction: { maxWidth: 500, marginBottom: 6, color: '#244D43', fontFamily: 'Baloo2_400Regular', fontSize: 14, textAlign: 'center' },
  boardArea: { flex: 1, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center', paddingBottom: 8 },
  board: { flexDirection: 'row', flexWrap: 'wrap', alignContent: 'center', alignItems: 'center', justifyContent: 'center', width: '100%', maxWidth: 760, gap: 8 },
  footer: { alignItems: 'center', alignSelf: 'stretch', paddingTop: 4 },
  itemTile: { alignItems: 'center', justifyContent: 'center', padding: 6, backgroundColor: '#F2F58C', borderWidth: 2, borderColor: '#EBAE75', borderRadius: 14, ...(Platform.OS === 'web' ? { touchAction: 'none' as const } : {}) },
  itemTileIncorrect: { borderColor: '#E53935', backgroundColor: '#FFE4E1' },
  itemTileDragging: { zIndex: 10, elevation: 8, borderColor: '#7048E8', backgroundColor: '#FFF6B0', shadowColor: '#263B35', shadowOpacity: 0.25, shadowRadius: 10, shadowOffset: { width: 0, height: 5 } },
  groupTile: { minWidth: 0, minHeight:142, padding: 8, backgroundColor: '#F7FFF6', borderWidth: 3, borderColor: '#4B8E72', borderRadius: 16, gap: 6 },
  groupTileHovered: { borderColor: '#7048E8', borderWidth: 5, backgroundColor: '#F1ECFF', transform: [{ scale: 1.015 }] },
  groupHeader: { minHeight: 48, flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 3 },
  groupImage: { width: 30, height: 30 },
  groupName: { flexShrink: 1, color: '#193D34', fontFamily: 'Baloo2_700Bold', fontSize: 16, textAlign: 'center' },
  dropHint: { color: '#55756B', fontFamily: 'Baloo2_400Regular', fontSize: 12, textAlign: 'center' },
  assignedItems: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 3 },
  assignedItem: { width: 46, height: 46, alignItems: 'center', justifyContent: 'center', padding: 2, backgroundColor: '#D8F5E8', borderWidth: 1, borderColor: '#399779', borderRadius: 8 },
  assignedImage: { width: 39, height: 39 },
  feedbackArea: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  tileText: { color: '#244D43', fontFamily: 'Baloo2_700Bold', fontSize: 13, textAlign: 'center' },
  feedback: { marginTop: 4, color: '#285F56', backgroundColor: '#FFF3AE', borderColor: '#EBAE75', borderWidth: 1, borderRadius: 20, paddingHorizontal: 10, paddingVertical: 3, fontFamily: 'Baloo2_700Bold', fontSize: 14, textAlign: 'center' },
  complete: { marginTop: 4, color: '#16775E', fontFamily: 'Baloo2_700Bold', fontSize: 18, textAlign: 'center' },
  progress: { marginTop: 2, marginBottom: 2, color: '#244D43', fontFamily: 'Baloo2_700Bold', fontSize: 13 },
});
