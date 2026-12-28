import type { Pismo } from '../pismo';
import { Platform } from 'react-native';
import { apiUrl } from '../mobilni-api';

export type Kategorija = {
  id: number;
  naziv: string;
  opis: string | null;
  idNadkategorije: number | null;
};

export type Igrica = {
  id: number;
  idKategorije: number;
  naziv: string;
  opis: string | null;
  status: string;
};

const katalogApi = Platform.OS === 'web' && __DEV__ ? '/katalog-api' : apiUrl && `${apiUrl}/api`;

type Nivo = {
  id: number;
  idIgrice: number;
  redniBroj: number;
  naziv: string;
};

async function lista<T>(ruta: string, signal: AbortSignal, pismo: Pismo): Promise<T[]> {
  if (!katalogApi) throw new Error('Podesi EXPO_PUBLIC_API_URL za pristup katalogu.');
  const odgovor = await fetch(katalogApi + ruta + `?pismo=${pismo}`, { cache: 'no-store', signal });
  if (!odgovor.ok) throw new Error('HTTP ' + odgovor.status);
  const podaci = await odgovor.json();
  if (!Array.isArray(podaci)) throw new Error('Neispravan odgovor kataloga.');
  return podaci;
}

export function ucitajKategorije(signal: AbortSignal, pismo: Pismo) {
  return lista<Kategorija>('/kategorije', signal, pismo);
}

export async function aktivneIgrice(id: number, signal: AbortSignal, pismo: Pismo) {
  const igrice = await lista<Igrica>('/igrice', signal, pismo);
  return igrice.filter(i => i.idKategorije === id && i.status === 'AKTIVNA');
}

export async function nivoiIgrice(id: number, signal: AbortSignal, pismo: Pismo) {
  const nivoi = await lista<Nivo>('/nivoi', signal, pismo);
  return nivoi.filter(n => n.idIgrice === id).sort((a, b) => a.redniBroj - b.redniBroj);
}
