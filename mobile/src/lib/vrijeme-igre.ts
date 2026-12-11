import { useCallback, useEffect, useRef, useState } from 'react';

export function useVrijemeIgre(zavrseno: boolean) {
  const pocetak = useRef<number | null>(null);
  const [sekunde, setSekunde] = useState(0);
  const [pokrenuto, setPokrenuto] = useState(false);
  const zapocni = useCallback(() => {
    if (pocetak.current === null) { pocetak.current = Date.now(); setPokrenuto(true); }
  }, []);
  const resetuj = useCallback(() => { pocetak.current = null; setSekunde(0); setPokrenuto(false); }, []);
  useEffect(() => {
    if (!pokrenuto) return;
    if (zavrseno) {
      setSekunde(Math.floor((Date.now() - (pocetak.current ?? Date.now())) / 1000));
      return;
    }
    const tick = () => setSekunde(Math.floor((Date.now() - (pocetak.current ?? Date.now())) / 1000));
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [pokrenuto, zavrseno]);
  return { sekunde, zapocni, resetuj };
}

export function prikaziVrijeme(sekunde: number) {
  return `${Math.floor(sekunde / 60)}:${String(sekunde % 60).padStart(2, '0')}`;
}
