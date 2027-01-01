import { mobilniApi, provjeriOdgovor } from '../mobilni-api';

export type OdabranaAktivnost = { idAktivnosti: number; redniBroj: number; maksimalniBodovi: number };
export type Napredak = { idIgraca: number; nivoi: { idIgrice: number; idNivoa: number; najboljiBodovi: number }[] };
export type PokusajNivoa = {
  id: number;
  idIgraca: number;
  idIgrice: number;
  idNivoa: number;
  status: 'U_TOKU' | 'ZAVRSEN' | 'PREKINUT';
  osvojeniBodovi: number;
  maksimalniBodovi: number;
  aktivnosti: { id: number; idAktivnosti: number; status: 'U_TOKU' | 'ZAVRSEN' | 'PREKINUT' }[];
};

async function zahtjev<T>(putanja: string, metoda: 'GET' | 'POST', tijelo?: unknown): Promise<T> {
  const odgovor = await mobilniApi(putanja, {
    method: metoda,
    ...(tijelo === undefined ? {} : { body: JSON.stringify(tijelo) }),
  });
  await provjeriOdgovor(odgovor, 'Pokušaj trenutno nije dostupan.');
  return odgovor.json() as Promise<T>;
}

export const pokusajiApi = {
  bodoviIgrica: (idIgraca: number) => zahtjev<Record<string, number>>(`/api/igraci/${idIgraca}/bodovi-igrica`, 'GET'),
  zapocni: (idIgraca: number, idIgrice: number, idNivoa: number) =>
    zahtjev<PokusajNivoa>('/api/pokusaji-igre', 'POST', { idIgraca, idIgrice, idNivoa }),
  dohvati: (id: number) => zahtjev<PokusajNivoa>(`/api/pokusaji-igre/${id}`, 'GET'),
  odabrane: (id: number) =>
    zahtjev<OdabranaAktivnost[]>(`/api/pokusaji-igre/${id}/odabrane-aktivnosti`, 'GET'),
  zapocniAktivnost: (id: number, idAktivnosti: number) =>
    zahtjev<{ id: number }>(`/api/pokusaji-igre/${id}/pokusaji-aktivnosti`, 'POST', { idAktivnosti }),
  preskociAktivnost: (idPokusajaAktivnosti: number) =>
    zahtjev(`/api/pokusaji-aktivnosti/${idPokusajaAktivnosti}/preskoci`, 'POST'),
  zavrsi: (id: number) => zahtjev<PokusajNivoa>(`/api/pokusaji-igre/${id}/zavrsetak`, 'POST'),
  prekini: (id: number) => zahtjev<PokusajNivoa>(`/api/pokusaji-igre/${id}/prekid`, 'POST'),
};
