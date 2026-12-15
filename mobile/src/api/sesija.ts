/**
 * Mjesto za prijavu korisnika (Osoba 5). Backend za /api/pokusaji-aktivnosti/** traži prijavljenog
 * korisnika (ROLE_KORISNIK) i CSRF zaglavlje na POST/PUT. Kad se dogovori prijenos sesije ili tokena,
 * vraćaju se zaglavlja ovdje i svi pozivi u igre-api.ts ih automatski koriste.
 */
export async function zaglavljaZaUpis(): Promise<Record<string, string>> {
  return {};
}

export async function zaglavljaZaCitanje(): Promise<Record<string, string>> {
  return {};
}
