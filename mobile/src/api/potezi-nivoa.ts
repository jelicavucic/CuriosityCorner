import { mobilniApi, provjeriOdgovor } from '../mobilni-api';

export type SacuvaniPotez = { vrsta: string; sadrzaj: string; tacno: boolean; osvojeniBodovi: number; zavrsena: boolean };
export async function stanjePoteza(id: string): Promise<{ potezi: SacuvaniPotez[]; osvojeniBodovi: number }> {
  const odgovor = await mobilniApi(`/api/pokusaji-aktivnosti/${id}`, { method: 'GET' });
  await provjeriOdgovor(odgovor, 'Pokušaj nije moguće učitati.');
  return odgovor.json();
}
export async function posaljiPotez(id: string, tip: 'spajanje' | 'razvrstavanje', tijelo: object): Promise<SacuvaniPotez> {
  const odgovor = await mobilniApi(`/api/pokusaji-aktivnosti/${id}/${tip}/potezi`, { method: 'POST', body: JSON.stringify(tijelo) });
  await provjeriOdgovor(odgovor, 'Potez nije moguće sačuvati.');
  return odgovor.json();
}
