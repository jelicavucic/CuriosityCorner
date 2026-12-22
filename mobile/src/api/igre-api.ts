import { zaglavljaZaCitanje, zaglavljaZaUpis } from './sesija';

const apiUrl = process.env.EXPO_PUBLIC_API_URL?.trim().replace(/\/+$/, '');

export type PotvrdjenoSlovo = { pozicija: number; znak: string };

export type SlaganjeSlova = {
  brojSlova: number;
  duzineRijeci: number[];
  ponudjenaSlova: string[];
  putanjaSlike: string | null;
  maksimalniBodovi: number;
  potvrdjenaSlova: PotvrdjenoSlovo[];
};

export type OdgovorSlova = {
  idZahtjeva: string;
  vrsta: string;
  sadrzaj: string;
  tacno: boolean;
  dodijeljeniBodovi: number;
  osvojeniBodovi: number;
  zavrsena: boolean;
  potvrdjenaSlova: PotvrdjenoSlovo[];
};

export type Bajka = {
  naslov: string;
  tekst: string;
  putanjaNaslovneSlike: string | null;
  putanjaAudioZapisa: string | null;
  posljednjaPozicijaSekunde: number;
  /** Broj slova (bez razmaka) pročitanih prije stranice na kojoj je dijete stalo. */
  posljednjiZnak: number;
  maksimalniBodovi: number;
  zavrseno: boolean;
};

export type MjestoBajke = { sekunde?: number; znak?: number };

export type ZavrsetakBajke = {
  idZahtjeva: string;
  tacno: boolean;
  dodijeljeniBodovi: number;
  osvojeniBodovi: number;
  zavrsena: boolean;
};

export interface IgreApi {
  slaganjeSlova(idPokusaja: number): Promise<SlaganjeSlova>;
  posaljiSlovo(idPokusaja: number, pozicija: number, znak: string, idZahtjeva: string): Promise<OdgovorSlova>;
  bajka(idPokusaja: number): Promise<Bajka>;
  spremiPoziciju(idPokusaja: number, mjesto: MjestoBajke): Promise<void>;
  zavrsiBajku(idPokusaja: number, idZahtjeva: string): Promise<ZavrsetakBajke>;
}

export class ApiGreska extends Error {
  status: number;

  constructor(status: number, poruka: string) {
    super(poruka);
    this.status = status;
  }
}

/** Putanje s backenda (npr. /api/fajlovi/1) postaju potpune adrese. */
export function adresaFajla(putanja: string | null): string | undefined {
  return putanja && apiUrl ? `${apiUrl}${putanja}` : undefined;
}

export function noviUUID(): string {
  const c = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  if (c?.randomUUID) return c.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (znak) => {
    const r = Math.floor(Math.random() * 16);
    return (znak === 'x' ? r : (r & 3) | 8).toString(16);
  });
}

const pauza = (ms: number) => new Promise((rijeseno) => setTimeout(rijeseno, ms));

/** Mrežne greške i 5xx se ponavljaju; potezi šalju isti idZahtjeva pa server ne dodjeljuje bodove dvaput. */
export async function sPonavljanjem<T>(posao: () => Promise<T>, pokusaja = 3): Promise<T> {
  for (let i = 1; ; i++) {
    try {
      return await posao();
    } catch (greska) {
      const privremena = greska instanceof ApiGreska && (greska.status === 0 || greska.status >= 500);
      if (!privremena || i >= pokusaja) throw greska;
      await pauza(400 * i);
    }
  }
}

export async function zahtjev<T>(metoda: 'GET' | 'POST' | 'PUT', putanja: string, tijelo?: unknown): Promise<T> {
  if (!apiUrl) throw new ApiGreska(0, 'Podesi EXPO_PUBLIC_API_URL u mobile/.env.local.');
  let odgovor: Response;
  try {
    odgovor = await fetch(`${apiUrl}/api${putanja}`, {
      method: metoda,
      credentials: 'include',
      cache: 'no-store',
      headers: {
        Accept: 'application/json',
        ...(tijelo === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(metoda === 'GET' ? await zaglavljaZaCitanje() : await zaglavljaZaUpis()),
      },
      body: tijelo === undefined ? undefined : JSON.stringify(tijelo),
    });
  } catch {
    throw new ApiGreska(0, 'Nema veze s poslužiteljem.');
  }
  if (!odgovor.ok) {
    const problem = await odgovor.json().catch(() => null);
    throw new ApiGreska(odgovor.status, problem?.detail ?? `Zahtjev nije uspio (HTTP ${odgovor.status}).`);
  }
  return odgovor.json();
}

const pokusaj = (id: number) => `/pokusaji-aktivnosti/${id}`;

export const stvarniApi: IgreApi = {
  slaganjeSlova: (id) => sPonavljanjem(() => zahtjev('GET', `${pokusaj(id)}/slaganje-slova`)),
  posaljiSlovo: (id, pozicija, izabraniZnak, idZahtjeva) =>
    sPonavljanjem(() => zahtjev('POST', `${pokusaj(id)}/slova`, { idZahtjeva, pozicija, izabraniZnak })),
  bajka: (id) => sPonavljanjem(() => zahtjev('GET', `${pokusaj(id)}/bajka`)),
  spremiPoziciju: async (id, { sekunde, znak }) => {
    await zahtjev('PUT', `${pokusaj(id)}/pregled-bajke`, {
      ...(sekunde === undefined ? {} : { posljednjaPozicijaSekunde: Math.max(0, Math.floor(sekunde)) }),
      ...(znak === undefined ? {} : { posljednjiZnak: Math.max(0, Math.floor(znak)) }),
    });
  },
  zavrsiBajku: (id, idZahtjeva) =>
    sPonavljanjem(() => zahtjev('POST', `${pokusaj(id)}/zavrsetak-bajke`, { idZahtjeva })),
};

// ---------------------------------------------------------------------------------------------
// Probni podaci: isti oblik odgovora i ista pravila kao backend, bez servera i prijave.
// Ekrani ih koriste kad se otvore s parametrom probno=1.
// ---------------------------------------------------------------------------------------------
const MAKSIMUM_BODOVA = 10;
const PROBNO_SLOVA = ['M', 'A', 'Č', 'K', 'A'];
type ProbnoStanje = { potvrdjena: Map<number, string>; bodovi: number; pozicijaBajke: number; znakBajke: number; bajkaZavrsena: boolean };
const probnaStanja = new Map<number, ProbnoStanje>();
/** Svaki probni pokušaj (ID) ima svoje stanje, pa završeno čitanje ne utiče na slušanje ni na slaganje slova. */
const probnoStanje = (id: number): ProbnoStanje => {
  let stanje = probnaStanja.get(id);
  if (!stanje) {
    stanje = { potvrdjena: new Map(), bodovi: 0, pozicijaBajke: 0, znakBajke: 0, bajkaZavrsena: false };
    probnaStanja.set(id, stanje);
  }
  return stanje;
};

const PROBNA_BAJKA =
  'Jednom davno, u šumi punoj zelenih drveća, živio je mali medo po imenu Medo Miško. ' +
  'Svako jutro bi izašao iz svoje jazbine i pozdravio sunce.\n\n' +
  'Jednog dana Miško je naišao na malog zeca koji je plakao pod hrastom. "Zašto plačeš?" upitao je medo. ' +
  '"Izgubio sam svoju mrkvu", šmrcnuo je zeko. Medo se nasmiješio i rekao: "Tražit ćemo je zajedno."\n\n' +
  'Zajedno su pretražili livadu, potok i brežuljak. Na kraju su našli mrkvu u visokoj travi. ' +
  'Zeko je poskočio od sreće, a medo se toplo nasmijao.\n\n' +
  'Od tog dana medo i zeko postali su najbolji prijatelji. Kraj.';

const odgodi = <T,>(vrijednost: T) => pauza(250).then(() => vrijednost);

export const probniApi: IgreApi = {
  slaganjeSlova: (id) => odgodi({
    brojSlova: PROBNO_SLOVA.length,
    duzineRijeci: [PROBNO_SLOVA.length],
    ponudjenaSlova: ['K', 'A', 'M', 'A', 'Č'],
    putanjaSlike: null,
    maksimalniBodovi: MAKSIMUM_BODOVA,
    potvrdjenaSlova: potvrdjenaIzProbnog(id),
  }),
  posaljiSlovo: async (id, pozicija, znak, idZahtjeva) => {
    await pauza(250);
    const stanje = probnoStanje(id);
    if (pozicija < 0 || pozicija >= PROBNO_SLOVA.length) throw new ApiGreska(400, 'Pozicija ne postoji u ciljnom tekstu.');
    const tacno = PROBNO_SLOVA[pozicija] === znak.toUpperCase();
    let dodijeljeni = 0;
    if (tacno && !stanje.potvrdjena.has(pozicija)) {
      const k = stanje.potvrdjena.size + 1;
      const n = PROBNO_SLOVA.length;
      dodijeljeni = Math.floor((MAKSIMUM_BODOVA * k) / n) - Math.floor((MAKSIMUM_BODOVA * (k - 1)) / n);
      stanje.potvrdjena.set(pozicija, znak.toUpperCase());
    }
    stanje.bodovi += dodijeljeni;
    return {
      idZahtjeva, vrsta: 'slova', sadrzaj: `${pozicija}:${znak}`, tacno,
      dodijeljeniBodovi: dodijeljeni, osvojeniBodovi: stanje.bodovi,
      zavrsena: stanje.potvrdjena.size === PROBNO_SLOVA.length,
      potvrdjenaSlova: potvrdjenaIzProbnog(id),
    };
  },
  bajka: (id) => odgodi({
    naslov: 'Medo i zeko', tekst: PROBNA_BAJKA, putanjaNaslovneSlike: null, putanjaAudioZapisa: null,
    posljednjaPozicijaSekunde: probnoStanje(id).pozicijaBajke, posljednjiZnak: probnoStanje(id).znakBajke,
    maksimalniBodovi: MAKSIMUM_BODOVA,
    zavrseno: probnoStanje(id).bajkaZavrsena,
  }),
  spremiPoziciju: async (id, { sekunde, znak }) => {
    const stanje = probnoStanje(id);
    if (sekunde !== undefined) stanje.pozicijaBajke = Math.floor(sekunde);
    if (znak !== undefined) stanje.znakBajke = Math.floor(znak);
  },
  zavrsiBajku: async (id, idZahtjeva) => {
    await pauza(250);
    probnoStanje(id).bajkaZavrsena = true;
    return { idZahtjeva, tacno: true, dodijeljeniBodovi: MAKSIMUM_BODOVA, osvojeniBodovi: MAKSIMUM_BODOVA, zavrsena: true };
  },
};

function potvrdjenaIzProbnog(id: number): PotvrdjenoSlovo[] {
  return [...probnoStanje(id).potvrdjena.entries()].sort((a, b) => a[0] - b[0])
    .map(([pozicija, znak]) => ({ pozicija, znak }));
}

export const izaberiApi = (probno: boolean): IgreApi => (probno ? probniApi : stvarniApi);
