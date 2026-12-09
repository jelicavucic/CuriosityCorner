import { useEffect, useState } from 'react';
import { dohvatiLokalniProfil, sacuvajProbneBodove, type ProbnaAktivnost } from './lokalni-rezultati';

const apiUrl = process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, '');

export function procitajMaksimum(vrijednost: string | string[] | undefined): number | null {
  const tekst = Array.isArray(vrijednost) ? vrijednost[0] : vrijednost;
  if (!tekst || !/^\d+$/.test(tekst)) return null;
  const broj = Number(tekst);
  return Number.isSafeInteger(broj) ? broj : null;
}

export function izracunajBodove(maksimum: number, tacno: number, ukupno: number, greske: number): number {
  if (ukupno <= 0) return 0;
  return Math.max(0, Math.floor(maksimum * Math.min(tacno, ukupno) / ukupno) - greske);
}

export function useSacuvajProbniRezultat(tip: ProbnaAktivnost, id: number, bodovi: number | null, zavrseno: boolean) {
  const [poruka, setPoruka] = useState('');
  useEffect(() => {
    if (!zavrseno || bodovi === null || !Number.isSafeInteger(id) || id <= 0 || !apiUrl) return;
    let aktivan = true;
    setPoruka('Čuvamo rezultat na ovom uređaju...');
    void dohvatiLokalniProfil().then(async profil => {
      if (!profil) throw new Error('Nije odabran profil.');
      return sacuvajProbneBodove(profil, apiUrl, String(id), tip, bodovi);
    }).then(() => { if (aktivan) setPoruka('Rezultat je sačuvan samo na ovom uređaju.'); })
      .catch(() => { if (aktivan) setPoruka('Rezultat nije sačuvan. Provjeri profil i postavke uređaja.'); });
    return () => { aktivan = false; };
  }, [tip, id, bodovi, zavrseno]);
  return zavrseno ? poruka : '';
}
