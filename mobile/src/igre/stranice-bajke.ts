/**
 * Dijeli tekst bajke na stranice: cijeli odlomci dok staju, duži odlomci po rečenicama,
 * a rečenica koja ne staje po riječima. `najviseZnakova` zavisi od veličine ekrana.
 */
export function podijeliNaStranice(tekst: string, najviseZnakova: number): string[] {
  const granica = Math.max(40, Math.floor(najviseZnakova));
  const odlomci = tekst.replace(/\r\n?/g, '\n').split(/\n+/).map((o) => o.trim()).filter(Boolean);

  const dijelovi: string[] = [];
  for (const odlomak of odlomci) {
    if (odlomak.length <= granica) {
      dijelovi.push(odlomak);
      continue;
    }
    // Duži odlomak: rečenice se spajaju dok staju na stranicu.
    let trenutni = '';
    for (const recenica of recenice(odlomak)) {
      for (const dio of recenica.length > granica ? poRijecima(recenica, granica) : [recenica]) {
        if (trenutni && (trenutni + ' ' + dio).length > granica) {
          dijelovi.push(trenutni);
          trenutni = dio;
        } else {
          trenutni = trenutni ? `${trenutni} ${dio}` : dio;
        }
      }
    }
    if (trenutni) dijelovi.push(trenutni);
  }

  // Kratki odlomci se spajaju na istu stranicu dok staju; duži dijelovi ostaju sami.
  const stranice: string[] = [];
  for (const dio of dijelovi) {
    const zadnja = stranice[stranice.length - 1];
    if (zadnja !== undefined && (zadnja + '\n\n' + dio).length <= granica) {
      stranice[stranice.length - 1] = `${zadnja}\n\n${dio}`;
    } else {
      stranice.push(dio);
    }
  }
  return stranice;
}

function recenice(odlomak: string): string[] {
  return (odlomak.match(/[^.!?…]+(?:[.!?…]+["”»')\]]*)?\s*/g) ?? [odlomak])
    .map((r) => r.trim()).filter(Boolean);
}

function poRijecima(recenica: string, granica: number): string[] {
  const dijelovi: string[] = [];
  let trenutni = '';
  for (const rijec of recenica.split(/\s+/)) {
    if (trenutni && (trenutni + ' ' + rijec).length > granica) {
      dijelovi.push(trenutni);
      trenutni = rijec;
    } else {
      trenutni = trenutni ? `${trenutni} ${rijec}` : rijec;
    }
  }
  if (trenutni) dijelovi.push(trenutni);
  return dijelovi;
}

/** Procjena broja znakova koji stane na stranicu pri zadanoj veličini ekrana i fonta. */
export function znakovaPoStranici(sirina: number, visina: number, velicinaFonta: number, visinaReda: number): number {
  const poReduZnakova = Math.max(10, Math.floor((sirina - 72) / (velicinaFonta * 0.52)));
  const redova = Math.max(4, Math.floor((visina - 380) / visinaReda));
  return Math.floor(poReduZnakova * redova * 0.8);
}

const bezRazmaka = (tekst: string) => tekst.replace(/\s+/g, '').length;

/**
 * Za svaku stranicu (naslovna stranica je prva i počinje od 0): broj slova bez razmaka prije nje.
 * Ta mjera ne zavisi od veličine ekrana, pa se mjesto čitanja može vratiti i na drugom telefonu.
 */
export function pocetciStranica(tekstStranice: string[]): number[] {
  const pocetci = [0];
  let ukupno = 0;
  for (const tekst of tekstStranice) {
    pocetci.push(ukupno);
    ukupno += bezRazmaka(tekst);
  }
  return pocetci;
}

/** Zadnja stranica koja počinje na ili prije zadanog znaka. */
export function stranicaZaZnak(pocetci: number[], znak: number): number {
  if (znak <= 0) return 0; // ništa nije pročitano: naslovna stranica
  let rezultat = 0;
  for (let i = 0; i < pocetci.length; i++) if (pocetci[i] <= znak) rezultat = i;
  return rezultat;
}
