import Constants from 'expo-constants';
import { Platform } from 'react-native';

const podesenaAdresa = process.env.EXPO_PUBLIC_API_URL?.trim().replace(/\/+$/, '');
const expoHost = Constants.expoConfig?.hostUri?.split(':')[0];
const lokalnaAdresa = /^http:\/\/(localhost|127\.0\.0\.1)(?=[:/]|$)/;

// Na telefonu localhost označava telefon. Expo u LAN režimu zna adresu računara.
export const apiUrl = __DEV__ && Platform.OS !== 'web' && expoHost
  ? podesenaAdresa?.replace(lokalnaAdresa, `http://${expoHost}`)
  : podesenaAdresa;
const apiPrijave = __DEV__ && Platform.OS === 'web' ? '/mobilni-api' : apiUrl;

export async function mobilniApi(path: string, options: RequestInit = {}, traziCsrf = true) {
  if (!apiPrijave) throw new Error('Adresa backenda nije podešena.');
  const headers = new Headers(options.headers);
  if (traziCsrf && options.method && options.method !== 'GET') {
    const odgovor = await fetch(`${apiPrijave}/api/auth/csrf`, {
      credentials: 'include',
      signal: options.signal,
    });
    if (!odgovor.ok) throw new Error('Nije moguće pokrenuti sigurnu sesiju.');
    const { headerName, token } = await odgovor.json();
    headers.set(headerName, token);
  }
  if (options.body) headers.set('Content-Type', 'application/json');
  const odgovor = await fetch(`${apiPrijave}${path}`, { ...options, headers, credentials: 'include' });
  if (apiPrijave === '/mobilni-api' && odgovor.status === 502) {
    throw new Error('Expo ne može dobiti odgovor od backenda. Provjeri terminal backenda.');
  }
  return odgovor;
}

export async function provjeriOdgovor(odgovor: Response, fallback: string) {
  if (odgovor.ok) return;
  const problem = await odgovor.json().catch(() => null);
  if (odgovor.status === 401) throw new Error('Prijava je istekla. Prijavi se ponovo.');
  if (odgovor.status === 403) throw new Error('Zahtjev je odbijen. Provjeri prijavu i pokušaj ponovo.');
  if (odgovor.status === 404 && typeof problem?.detail !== 'string') {
    throw new Error('Tražena ruta nije dostupna. Provjeri da li je backend pokrenut s najnovijim izmjenama.');
  }
  const detalj = typeof problem?.detail === 'string' ? problem.detail : fallback;
  throw new Error(`${detalj} (HTTP ${odgovor.status})`);
}
