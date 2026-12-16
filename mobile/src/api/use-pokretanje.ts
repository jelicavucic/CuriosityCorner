import { useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

import { pripremiAktivnost, type ZahtjevZaPokretanje } from './pokretanje';

/**
 * Za onPress pločice u katalogu:
 *   const { pokreni, zauzeto, greska } = usePokretanje();
 *   <TouchableOpacity disabled={zauzeto} onPress={() => pokreni({ idIgraca, idIgrice, idNivoa, idAktivnosti,
 *       nacinBajke: nacinBajkeIzNaziva(nazivPotkategorije) })}>
 */
export function usePokretanje() {
  const router = useRouter();
  const [zauzeto, setZauzeto] = useState(false);
  const [greska, setGreska] = useState<string>();
  const radi = useRef(false);

  const pokreni = useCallback(async (zahtjev: ZahtjevZaPokretanje) => {
    if (radi.current) return; // dvostruki dodir ne smije napraviti dva pokušaja
    radi.current = true;
    setZauzeto(true);
    setGreska(undefined);
    try {
      router.push(await pripremiAktivnost(zahtjev));
    } catch (e) {
      setGreska(e instanceof Error ? e.message : 'Aktivnost se ne može pokrenuti.');
    } finally {
      radi.current = false;
      setZauzeto(false);
    }
  }, [router]);

  return { pokreni, zauzeto, greska };
}
