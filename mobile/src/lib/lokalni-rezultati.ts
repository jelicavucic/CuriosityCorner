import AsyncStorage from '@react-native-async-storage/async-storage';

// Privremeni profili i rezultati ostaju na ovom uređaju / u ovom browseru.
const AKTIVNI_PROFIL = 'curiosity-corner:probni-aktivni-profil:v1';
const BAZA = 'curiosity-corner:probni-rezultati:v1';
export type LokalniProfil = { id: string; ime: string; grupaUzrasta?: '4_5' | '6_7' | '8_9' | '10_PLUS' };
export type RezultatMemorije = { vrijemeMs: number; najboljiMs: number; bodovi: number | null; najboljiBodovi?: number | null };
export type PokusajOsmosmjerke = { id: string; brojRijeci: number; ukupnoRijeci: number; bodovi: number | null; zavrsen: boolean };
let redUpisa: Promise<unknown> = Promise.resolve();

function kljuc(profil: LokalniProfil, izvor: string, igra: string, aktivnost: string) {
  return [BAZA, profil.id, izvor, igra, aktivnost].map(encodeURIComponent).join(':');
}

function upisiRedom<T>(posao: () => Promise<T>): Promise<T> {
  const sljedeci = redUpisa.then(posao, posao);
  redUpisa = sljedeci.catch(() => {});
  return sljedeci;
}

export async function odaberiLokalniProfil(idIgraca: string, ime: string, grupaUzrasta?: LokalniProfil['grupaUzrasta']) {
  const profil: LokalniProfil = { id: `igrac:${idIgraca}`, ime, grupaUzrasta };
  await AsyncStorage.setItem(AKTIVNI_PROFIL, JSON.stringify(profil));
}

export async function ukloniAktivniProfil() {
  await AsyncStorage.removeItem(AKTIVNI_PROFIL);
}

export async function dohvatiLokalniProfil(): Promise<LokalniProfil | null> {
  const vrijednost = await AsyncStorage.getItem(AKTIVNI_PROFIL);
  if (!vrijednost) return null;
  const profil: unknown = JSON.parse(vrijednost);
  if (typeof profil !== 'object' || profil === null || !('id' in profil) || !('ime' in profil)
      || typeof profil.id !== 'string' || typeof profil.ime !== 'string') return null;
  return profil as LokalniProfil;
}

export async function procitajMemoriju(profil: LokalniProfil, izvor: string, aktivnost: string): Promise<RezultatMemorije | null> {
  await redUpisa;
  const zapis = await AsyncStorage.getItem(kljuc(profil, izvor, 'memorija', aktivnost));
  return zapis ? JSON.parse(zapis) as RezultatMemorije : null;
}

export function sacuvajMemoriju(profil: LokalniProfil, izvor: string, aktivnost: string, vrijemeMs: number, bodovi: number | null) {
  return upisiRedom(async () => {
    const k = kljuc(profil, izvor, 'memorija', aktivnost);
    const prethodni = await AsyncStorage.getItem(k);
    const stari: RezultatMemorije | null = prethodni ? JSON.parse(prethodni) : null;
    const prethodniBodovi = stari?.najboljiBodovi ?? stari?.bodovi ?? null;
    const najboljiBodovi = bodovi === null ? prethodniBodovi : Math.max(bodovi, prethodniBodovi ?? 0);
    const rezultat = { vrijemeMs, najboljiMs: stari ? Math.min(stari.najboljiMs, vrijemeMs) : vrijemeMs, bodovi, najboljiBodovi };
    await AsyncStorage.setItem(k, JSON.stringify(rezultat));
    return rezultat;
  });
}

export async function procitajOsmosmjerku(profil: LokalniProfil, izvor: string, aktivnost: string): Promise<PokusajOsmosmjerke[]> {
  await redUpisa;
  const zapis = await AsyncStorage.getItem(kljuc(profil, izvor, 'osmosmjerka', aktivnost));
  return zapis ? JSON.parse(zapis) as PokusajOsmosmjerke[] : [];
}

export function sacuvajOsmosmjerku(profil: LokalniProfil, izvor: string, aktivnost: string, pokusaj: PokusajOsmosmjerke) {
  return upisiRedom(async () => {
    const k = kljuc(profil, izvor, 'osmosmjerka', aktivnost);
    const zapis = await AsyncStorage.getItem(k);
    const prethodni: PokusajOsmosmjerke[] = zapis ? JSON.parse(zapis) : [];
    const indeks = prethodni.findIndex(p => p.id === pokusaj.id);
    if (indeks < 0) prethodni.push(pokusaj);
    else prethodni[indeks] = pokusaj;
    await AsyncStorage.setItem(k, JSON.stringify(prethodni));
    return pokusaj;
  });
}

export type ProbnaAktivnost = 'pitanje' | 'spajanje' | 'razvrstavanje';

export function sacuvajProbneBodove(profil: LokalniProfil, izvor: string, aktivnost: string, tip: ProbnaAktivnost, bodovi: number) {
  return upisiRedom(async () => {
    const k = kljuc(profil, izvor, tip, aktivnost);
    const zapis = await AsyncStorage.getItem(k);
    const stari: { najboljiBodovi: number } | null = zapis ? JSON.parse(zapis) : null;
    const najboljiBodovi = Math.max(stari?.najboljiBodovi ?? 0, bodovi);
    await AsyncStorage.setItem(k, JSON.stringify({ najboljiBodovi }));
    return najboljiBodovi;
  });
}

// Briše probne rezultate samo ovog profila i servera.
export function obrisiLokalneRezultate(profil: LokalniProfil, izvor: string) {
  return upisiRedom(async () => {
    const prefiks = [BAZA, profil.id, izvor].map(encodeURIComponent).join(':') + ':';
    const kljucevi = (await AsyncStorage.getAllKeys()).filter(k => k.startsWith(prefiks));
    if (kljucevi.length) await AsyncStorage.multiRemove(kljucevi);
  });
}

// Samo najveći rezultat po aktivnosti ulazi u zbir; ponavljanje ne dodaje bodove.
export async function najboljiBodoviPoAktivnosti(profil: LokalniProfil, izvor: string): Promise<Record<string, number>> {
  await redUpisa;
  const prefiks = [BAZA, profil.id, izvor].map(encodeURIComponent).join(':') + ':';
  const kljucevi = (await AsyncStorage.getAllKeys()).filter(k => k.startsWith(prefiks));
  const rezultati = await AsyncStorage.multiGet(kljucevi);
  const najbolji: Record<string, number> = {};
  for (const [k, vrijednost] of rezultati) {
    if (!vrijednost) continue;
    const dijelovi = k.slice(prefiks.length).split(':');
    if (dijelovi.length !== 2 || !['memorija', 'osmosmjerka', 'pitanje', 'spajanje', 'razvrstavanje'].includes(dijelovi[0])) continue;
    const idAktivnosti = decodeURIComponent(dijelovi[1]);
    if (!/^\d+$/.test(idAktivnosti)) continue;
    const podaci: unknown = JSON.parse(vrijednost);
    let kandidati: unknown[];
    if (dijelovi[0] === 'memorija') {
      if (!podaci || typeof podaci !== 'object' || Array.isArray(podaci)) throw new Error('Neispravan rezultat memorije.');
      const rezultat = podaci as RezultatMemorije;
      kandidati = [rezultat.najboljiBodovi ?? rezultat.bodovi];
    } else if (dijelovi[0] === 'osmosmjerka') {
      if (!Array.isArray(podaci)) throw new Error('Neispravni rezultati osmosmjerke.');
      kandidati = podaci.map((p: PokusajOsmosmjerke) => p.bodovi);
    } else {
      if (!podaci || typeof podaci !== 'object' || Array.isArray(podaci)) throw new Error('Neispravni probni bodovi.');
      kandidati = [(podaci as { najboljiBodovi: unknown }).najboljiBodovi];
    }
    for (const bodovi of kandidati) {
      if (bodovi == null) continue;
      if (typeof bodovi !== 'number' || !Number.isSafeInteger(bodovi) || bodovi < 0) throw new Error('Neispravni bodovi.');
      najbolji[idAktivnosti] = Math.max(najbolji[idAktivnosti] ?? 0, bodovi);
    }
  }
  return najbolji;
}
