import { sPonavljanjem, zahtjev } from './igre-api';

/**
 * Pokretanje aktivnosti: nivo -> pokušaj igre -> pokušaj aktivnosti -> ekran prema tipu.
 * Rute i polja su iz MOBILNA-API.md. POST /pokusaji-igre uvijek pravi NOVI pokušaj, pa se prvo traži
 * otvoreni pokušaj istog nivoa u historiji igrača; tako dijete nastavlja bajku tamo gdje je stalo.
 */

export type NacinBajke = 'slusanje' | 'citanje';
export type Status = 'U_TOKU' | 'ZAVRSEN' | 'PREKINUT';

type PokusajIgre = { id: number; idIgraca: number; idIgrice: number; idNivoa: number; status: Status };
type PokusajAktivnosti = { id: number; idPokusajaIgre: number; idAktivnosti: number; status: Status };
type Aktivnost = { id: number; idNivoa: number; idTipa: number };
type TipAktivnosti = { id: number; oznaka: string };

export type RutaAktivnosti = {
  pathname: '/slaganje-slova' | '/bajka-slusanje' | '/bajka-citanje';
  params: { idPokusajaAktivnosti: string };
};

export type ZahtjevZaPokretanje = {
  idIgraca: number;
  idIgrice: number;
  idNivoa: number;
  idAktivnosti: number;
  nacinBajke?: NacinBajke;
};

/** "Audio bajke" / "Slušanje bajki" otvaraju slušanje, sve ostalo čitanje. */
export function nacinBajkeIzNaziva(naziv: string): NacinBajke {
  return /audio|slu[sš]/i.test(naziv) ? 'slusanje' : 'citanje';
}

export function rutaZaTip(oznaka: string, nacinBajke: NacinBajke = 'citanje'): RutaAktivnosti['pathname'] | null {
  if (oznaka === 'slaganje-slova') return '/slaganje-slova';
  if (oznaka === 'bajka') return nacinBajke === 'slusanje' ? '/bajka-slusanje' : '/bajka-citanje';
  return null;
}

export async function pronadjiIliZapocniIgru(idIgraca: number, idIgrice: number, idNivoa: number): Promise<number> {
  const historija = await sPonavljanjem(() => zahtjev<PokusajIgre[]>('GET', `/igraci/${idIgraca}/pokusaji-igre`));
  const otvoren = historija.find((p) => p.status === 'U_TOKU' && p.idIgrice === idIgrice && p.idNivoa === idNivoa);
  if (otvoren) return otvoren.id;
  // Bez ponavljanja: ponovljen POST bi napravio drugi pokušaj.
  const nova = await zahtjev<PokusajIgre>('POST', '/pokusaji-igre', { idIgraca, idIgrice, idNivoa });
  return nova.id;
}

export async function zapocniAktivnost(idPokusajaIgre: number, idAktivnosti: number): Promise<number> {
  // Ponovljeni početak iste aktivnosti vraća otvoreni pokušaj, pa je ponavljanje bezbjedno.
  const pokusaj = await sPonavljanjem(() =>
    zahtjev<PokusajAktivnosti>('POST', `/pokusaji-igre/${idPokusajaIgre}/pokusaji-aktivnosti`, { idAktivnosti }));
  return pokusaj.id;
}

export async function oznakaTipa(idAktivnosti: number): Promise<string> {
  const [aktivnosti, tipovi] = await Promise.all([
    sPonavljanjem(() => zahtjev<Aktivnost[]>('GET', '/aktivnosti')),
    sPonavljanjem(() => zahtjev<TipAktivnosti[]>('GET', '/tipovi-aktivnosti')),
  ]);
  const aktivnost = aktivnosti.find((a) => a.id === idAktivnosti);
  if (!aktivnost) throw new Error('Aktivnost nije pronađena.');
  const tip = tipovi.find((t) => t.id === aktivnost.idTipa);
  if (!tip) throw new Error('Tip aktivnosti nije pronađen.');
  return tip.oznaka;
}

/** Vraća rutu ekrana za aktivnost; poziva se pri dodiru pločice, a ekran se otvara s router.push(ruta). */
export async function pripremiAktivnost(z: ZahtjevZaPokretanje): Promise<RutaAktivnosti> {
  const oznaka = await oznakaTipa(z.idAktivnosti);
  const pathname = rutaZaTip(oznaka, z.nacinBajke);
  if (!pathname) throw new Error(`Tip aktivnosti "${oznaka}" još nema ekran.`);
  const idIgre = await pronadjiIliZapocniIgru(z.idIgraca, z.idIgrice, z.idNivoa);
  const idPokusaja = await zapocniAktivnost(idIgre, z.idAktivnosti);
  return { pathname, params: { idPokusajaAktivnosti: String(idPokusaja) } };
}
