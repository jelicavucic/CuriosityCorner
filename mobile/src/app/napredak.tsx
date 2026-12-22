import { useCallback, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import { LoadingState } from '../components/ui/async-state';
import NapredakScreen from '../components/NapredakScreen';
import { mobilniApi } from '../mobilni-api';

export default function NapredakRoute() {
  const router = useRouter();
  const [pristupDozvoljen, setPristupDozvoljen] = useState(false);
  const [provjeraUToku, setProvjeraUToku] = useState(true);

  useFocusEffect(useCallback(() => {
    let aktivan = true;
    setProvjeraUToku(true);
    void mobilniApi('/api/auth/roditeljski-kutak')
      .then((odgovor) => {
        if (!aktivan) return;
        if (odgovor.ok) {
          setPristupDozvoljen(true);
        } else {
          setPristupDozvoljen(false);
          router.replace('/roditeljski-kutak');
        }
      })
      .catch(() => {
        if (aktivan) {
          setPristupDozvoljen(false);
          router.replace('/roditeljski-kutak');
        }
      })
      .finally(() => { if (aktivan) setProvjeraUToku(false); });
    return () => { aktivan = false; };
  }, [router]));

  if (provjeraUToku || !pristupDozvoljen) return <LoadingState message="Provjeravam pristup roditeljskom kutku…" />;
  return <NapredakScreen />;
}