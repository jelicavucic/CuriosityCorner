import type { Pismo } from '../pismo';
import { zaglavljaZaCitanje, zaglavljaZaUpis } from './sesija';

const apiUrl = process.env.EXPO_PUBLIC_API_URL?.trim().replace(/\/+$/, '');

export type PotvrdjenoSlovo = { pozicija: number; znak: string };

export type SlaganjeSlova = {
  brojSlova: number;
  duzineRijeci: number[];
  ponudjenaSlova: string[];
  putanjaSlike: string | null;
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
  zavrseno: boolean;
};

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
  spremiPoziciju(idPokusaja: number, sekunde: number): Promise<void>;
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
async function sPonavljanjem<T>(posao: () => Promise<T>, pokusaja = 3): Promise<T> {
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

async function zahtjev<T>(metoda: 'GET' | 'POST' | 'PUT', putanja: string, tijelo?: unknown): Promise<T> {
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

const stvarniApi = (pismo: Pismo): IgreApi => ({
  slaganjeSlova: (id) => sPonavljanjem(() => zahtjev('GET', `${pokusaj(id)}/slaganje-slova?pismo=${pismo}`)),
  posaljiSlovo: (id, pozicija, izabraniZnak, idZahtjeva) =>
    sPonavljanjem(() => zahtjev('POST', `${pokusaj(id)}/slova?pismo=${pismo}`, { idZahtjeva, pozicija, izabraniZnak })),
  bajka: (id) => sPonavljanjem(() => zahtjev('GET', `${pokusaj(id)}/bajka?pismo=${pismo}`)),
  spremiPoziciju: async (id, sekunde) => {
    await zahtjev('PUT', `${pokusaj(id)}/pregled-bajke`, { posljednjaPozicijaSekunde: Math.max(0, Math.floor(sekunde)) });
  },
  zavrsiBajku: (id, idZahtjeva) =>
    sPonavljanjem(() => zahtjev('POST', `${pokusaj(id)}/zavrsetak-bajke`, { idZahtjeva })),
});

// ---------------------------------------------------------------------------------------------
// Probni podaci: isti oblik odgovora i ista pravila kao backend, bez servera i prijave.
// Ekrani ih koriste kad se otvore s parametrom probno=1.
// ---------------------------------------------------------------------------------------------
const MAKSIMUM_BODOVA = 10;
const PROBNO_SLOVA = ['M', 'A', 'Č', 'K', 'A'];
const probnoStanje = { potvrdjena: new Set<number>(), bodovi: 0, pozicijaBajke: 0, bajkaZavrsena: false };

const PROBNA_BAJKA =
  'Jednom davno, u šumi punoj zelenih drveća, živio je mali medo po imenu Medo Miško. ' +
  'Svako jutro bi izašao iz svoje jazbine i pozdravio sunce.\n\n' +
  'Jednog dana Miško je naišao na malog zeca koji je plakao pod hrastom. "Zašto plačeš?" upitao je medo. ' +
  '"Izgubio sam svoju mrkvu", šmrcnuo je zeko. Medo se nasmiješio i rekao: "Tražit ćemo je zajedno."\n\n' +
  'Zajedno su pretražili livadu, potok i brežuljak. Na kraju su našli mrkvu u visokoj travi. ' +
  'Zeko je poskočio od sreće, a medo se toplo nasmijao.\n\n' +
  'Od tog dana medo i zeko postali su najbolji prijatelji. Kraj.';

const PROBNA_BAJKA_CIR =
  'Једном давно, у шуми пуној зелених дрвећа, живио је мали медо по имену Медо Мишко. ' +
  'Свако јутро би изашао из своје јазбине и поздравио сунце.\n\n' +
  'Једног дана Мишко је наишао на малог зеца који је плакао под храстом. "Зашто плачеш?" упитао је медо. ' +
  '"Изгубио сам своју мркву", шмрцнуо је зеко. Медо се насмијешио и рекао: "Тражит ћемо је заједно."\n\n' +
  'Заједно су претражили ливаду, поток и брежуљак. На крају су нашли мркву у високој трави. ' +
  'Зеко је поскочио од среће, а медо се топло насмијао.\n\n' +
  'Од тог дана медо и зеко постали су најбољи пријатељи. Крај.';

const odgodi = <T,>(vrijednost: T) => pauza(250).then(() => vrijednost);

const probniApi = (pismo: Pismo): IgreApi => {
  const slova = pismo === 'cirilica' ? [...'МАЧКА'] : PROBNO_SLOVA;
  const potvrdjenaIzProbnog = () => [...probnoStanje.potvrdjena].sort((a, b) => a - b)
    .map(pozicija => ({ pozicija, znak: slova[pozicija] }));
  return {
    slaganjeSlova: () => odgodi({
      brojSlova: PROBNO_SLOVA.length,
      duzineRijeci: [PROBNO_SLOVA.length],
      ponudjenaSlova: [3, 1, 0, 4, 2].map(i => slova[i]),
      putanjaSlike: null,
      potvrdjenaSlova: potvrdjenaIzProbnog(),
    }),
    posaljiSlovo: async (_id, pozicija, znak, idZahtjeva) => {
      await pauza(250);
      if (pozicija < 0 || pozicija >= PROBNO_SLOVA.length) throw new ApiGreska(400, 'Pozicija ne postoji u ciljnom tekstu.');
      const tacno = slova[pozicija] === znak.toUpperCase();
      let dodijeljeni = 0;
      if (tacno && !probnoStanje.potvrdjena.has(pozicija)) {
        const k = probnoStanje.potvrdjena.size + 1;
        const n = PROBNO_SLOVA.length;
        dodijeljeni = Math.floor((MAKSIMUM_BODOVA * k) / n) - Math.floor((MAKSIMUM_BODOVA * (k - 1)) / n);
        probnoStanje.potvrdjena.add(pozicija);
      }
      probnoStanje.bodovi += dodijeljeni;
      return {
        idZahtjeva, vrsta: 'slova', sadrzaj: `${pozicija}:${znak}`, tacno,
        dodijeljeniBodovi: dodijeljeni, osvojeniBodovi: probnoStanje.bodovi,
        zavrsena: probnoStanje.potvrdjena.size === PROBNO_SLOVA.length,
        potvrdjenaSlova: potvrdjenaIzProbnog(),
      };
    },
    bajka: () => odgodi({
      naslov: pismo === 'cirilica' ? 'Медо и зеко' : 'Medo i zeko',
      tekst: pismo === 'cirilica' ? PROBNA_BAJKA_CIR : PROBNA_BAJKA, putanjaNaslovneSlike: null, putanjaAudioZapisa: null,
      posljednjaPozicijaSekunde: probnoStanje.pozicijaBajke, zavrseno: probnoStanje.bajkaZavrsena,
    }),
    spremiPoziciju: async (_id, sekunde) => { probnoStanje.pozicijaBajke = Math.floor(sekunde); },
    zavrsiBajku: async (_id, idZahtjeva) => {
      await pauza(250);
      probnoStanje.bajkaZavrsena = true;
      return { idZahtjeva, tacno: true, dodijeljeniBodovi: MAKSIMUM_BODOVA, osvojeniBodovi: MAKSIMUM_BODOVA, zavrsena: true };
    },
  };
};

export const izaberiApi = (probno: boolean, pismo: Pismo): IgreApi =>
  probno ? probniApi(pismo) : stvarniApi(pismo);
