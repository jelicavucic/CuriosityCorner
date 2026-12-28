import { Text } from '@/tekst';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { rjecnik } from './rjecnik';

export type Pismo = 'latinica' | 'cirilica';
const kljuc = 'curiosity-corner:pismo';
const Kontekst = createContext<{ pismo: Pismo; izaberi: (p: Pismo) => void } | null>(null);

export function PismoProvider({ children }: { children: ReactNode }) {
  const [pismo, izaberi] = useState<Pismo>();
  useEffect(() => {
    AsyncStorage.getItem(kljuc)
      .then(p => izaberi(p === 'cirilica' ? p : 'latinica'))
      .catch(() => izaberi('latinica'));
  }, []);
  useEffect(() => {
    if (pismo) void AsyncStorage.setItem(kljuc, pismo).catch(() => console.warn('Pismo nije sačuvano.'));
  }, [pismo]);
  if (!pismo) return null;
  return <Kontekst.Provider value={{ pismo, izaberi }}>{children}</Kontekst.Provider>;
}

const latinica = (tekst: string) => tekst;
const cirilica = (tekst: string) => rjecnik.get(tekst) ?? tekst;

export function usePismo() {
  const stanje = useContext(Kontekst);
  if (!stanje) throw new Error('Nedostaje PismoProvider');
  return { ...stanje, t: stanje.pismo === 'cirilica' ? cirilica : latinica };
}

const nazivi = { latinica: 'Latinica', cirilica: 'Ћирилица' };

export function IzborPisma({ top = 70, disabled = false }) {
  const { pismo, izaberi } = usePismo();
  const [otvoren, prikazi] = useState(false);
  const zatvori = () => prikazi(false);
  return (
    <View style={[stil.mjesto, { top }]}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: otvoren, disabled }}
        disabled={disabled} onPress={() => prikazi(true)} style={stil.dugme}>
        <Text numberOfLines={1} adjustsFontSizeToFit style={stil.tekst}>{nazivi[pismo]} ▾</Text>
      </Pressable>
      <Modal transparent visible={otvoren} onRequestClose={zatvori} animationType="fade">
        <View style={stil.zastor}>
          <Pressable style={StyleSheet.absoluteFill} onPress={zatvori}
            accessibilityLabel={pismo === 'cirilica' ? 'Затвори' : 'Zatvori'} />
          <View style={stil.meni}>
            {(['latinica', 'cirilica'] as const).map(p => (
              <Pressable key={p} accessibilityRole="radio" accessibilityState={{ checked: p === pismo }}
                style={[stil.opcija, pismo === p && stil.aktivna]}
                onPress={() => { izaberi(p); zatvori(); }}>
                <Text numberOfLines={1} adjustsFontSizeToFit style={stil.tekst}>{nazivi[p]}{pismo === p && '  ✓'}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const stil = StyleSheet.create({
  mjesto: { position: 'absolute', alignSelf: 'center', zIndex: 15 },
  dugme: { backgroundColor: '#F2F58C', borderColor: '#fff', borderWidth: 3, borderRadius: 24,
    width: 132, alignItems: 'center', height: 46, justifyContent: 'center' },
  tekst: { fontWeight: '700', fontSize: 17, color: '#472c50' },
  zastor: { flex: 1, backgroundColor: '#25153466', alignItems: 'center', justifyContent: 'center' },
  meni: { backgroundColor: 'white', padding: 10, borderRadius: 24, gap: 4 },
  opcija: { minWidth: 190, padding: 16, borderRadius: 16 },
  aktivna: { backgroundColor: '#9ADFCD' },
});
