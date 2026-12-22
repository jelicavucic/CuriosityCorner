import { useEffect, useRef, useState, type FormEvent, type RefObject } from 'react';
import { Blocks, Calculator, Ellipsis, Gamepad2, Pencil, Shapes, Trash2, Trophy } from 'lucide-react';
import { posaljiAdminZahtjev } from './auth';
import type { Kategorija } from './kategorije';

export type Igrica = {
  id: number;
  idKategorije: number;
  naziv: string;
  opis: string | null;
  status: string;
  minimalniUzrast: number;
  maksimalniUzrast: number;
};

const OPCIJE_UZRASTA = [
  { vrijednost: '4_5', naziv: '4–5 godina', minimalni: 4, maksimalni: 5 },
  { vrijednost: '6_7', naziv: '6–7 godina', minimalni: 6, maksimalni: 7 },
  { vrijednost: '8_9', naziv: '8–9 godina', minimalni: 8, maksimalni: 9 },
  { vrijednost: '10_PLUS', naziv: '10+ godina', minimalni: 10, maksimalni: 99 },
] as const;

function uzrastZaRaspon(minimalni: number | undefined, maksimalni: number | undefined) {
  return OPCIJE_UZRASTA.find(opcija => opcija.minimalni === minimalni && opcija.maksimalni === maksimalni)?.vrijednost ?? '';
}

const izgledIgrice = new Map([
  ['avantura brojeva', { Ikona: Blocks, boja: 'zuta' }],
  ['brojčana misija', { Ikona: Calculator, boja: 'mint' }],
  ['geometrijski svemir', { Ikona: Shapes, boja: 'lavanda' }],
  ['logički izazov', { Ikona: Trophy, boja: 'roze' }],
]);

export function izgledZaIgricu(naziv: string) {
  return izgledIgrice.get(naziv.toLocaleLowerCase()) ?? { Ikona: Gamepad2, boja: 'mint' };
}

export function oznakaStatusa(status: string) {
  return status === 'NACRT' ? 'Nacrt' : status === 'AKTIVNA' ? 'Aktivna'
    : status === 'NEAKTIVNA' ? 'Neaktivna' : status;
}

export function OpcijeZapisa({ oznaka, onUredi, onObrisi }: {
  oznaka: string;
  onUredi: () => void;
  onObrisi: () => void;
}) {
  const [otvoreno, setOtvoreno] = useState(false);
  const dugme = useRef<HTMLButtonElement>(null);

  function pokreni(akcija: () => void) {
    dugme.current?.focus();
    setOtvoreno(false);
    akcija();
  }

  return <div className="kategorija-opcije" onBlur={(event) => {
    if (!event.currentTarget.contains(event.relatedTarget)) setOtvoreno(false);
  }} onKeyDown={(event) => {
    if (event.key === 'Escape' && otvoreno) {
      dugme.current?.focus();
      setOtvoreno(false);
    }
  }}>
    <button ref={dugme} type="button" className="kategorija-opcije-dugme"
      aria-label={oznaka} aria-expanded={otvoreno}
      onClick={(event) => {
        event.currentTarget.focus();
        setOtvoreno(!otvoreno);
      }}><Ellipsis size={20} aria-hidden="true" /></button>
    {otvoreno && <div className="kategorija-opcije-panel">
      <button type="button" aria-haspopup="dialog" onClick={() => pokreni(onUredi)}>
        <Pencil size={16} aria-hidden="true" /> Uredi
      </button>
      <button type="button" aria-haspopup="dialog" className="kategorija-opcije-obrisi" onClick={() => pokreni(onObrisi)}>
        <Trash2 size={16} aria-hidden="true" /> Obriši
      </button>
    </div>}
  </div>;
}

export function ObrisiIgricu({ igrica, onObrisana, onZatvori }: {
  igrica: Igrica;
  onObrisana: (id: number) => void;
  onZatvori: () => void;
}) {
  const dijalog = useRef<HTMLDialogElement>(null);
  const [salje, setSalje] = useState(false);
  const [greska, setGreska] = useState('');

  useEffect(() => {
    if (!dijalog.current?.open) dijalog.current?.showModal();
  }, []);

  async function potvrdi(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (salje) return;
    setGreska('');
    setSalje(true);
    try {
      const odgovor = await posaljiAdminZahtjev('DELETE', `/api/igrice/${igrica.id}`);
      if (odgovor.status === 409) {
        throw new Error('Igricu nije moguće obrisati dok ima povezane nivoe, pokušaje igranja ili recenzije.');
      }
      if (!odgovor.ok) {
        const problem: { detail?: string } | null = await odgovor.json().catch(() => null);
        throw new Error(problem?.detail || 'Brisanje igrice nije uspjelo.');
      }
      dijalog.current?.close();
      onObrisana(igrica.id);
    } catch (error) {
      setGreska(error instanceof Error ? error.message : 'Brisanje igrice nije uspjelo.');
    } finally {
      setSalje(false);
    }
  }

  return <dialog ref={dijalog} className="admin-dijalog" aria-label="Obriši igricu"
    onClose={onZatvori} onCancel={(event) => { if (salje) event.preventDefault(); }}>
    <h2>Obriši igricu</h2>
    <form onSubmit={potvrdi}>
      <p>Želiš li obrisati igricu „{igrica.naziv}”?</p>
      {greska && <p className="error" role="alert">{greska}</p>}
      <div className="nova-igrica-akcije">
        <button type="button" className="secondary" autoFocus disabled={salje}
          onClick={() => dijalog.current?.close()}>Otkaži</button>
        <button type="submit" className="primary opasna-akcija" disabled={salje}>
          {salje ? 'Brisanje…' : 'Obriši'}
        </button>
      </div>
    </form>
  </dialog>;
}

type NovaIgricaProps = {
  dijalog: RefObject<HTMLDialogElement | null>;
  pocetnaKategorija?: number;
  igricaZaUredjivanje?: Igrica;
  kategorije: Kategorija[] | null;
  greskaKategorija: boolean;
  onKreirana: (igrica: Igrica) => void;
  onZatvori?: () => void;
};

export function NovaIgrica({
  dijalog, pocetnaKategorija, igricaZaUredjivanje, kategorije, greskaKategorija, onKreirana, onZatvori,
}: NovaIgricaProps) {
  const [salje, setSalje] = useState(false);
  const [greska, setGreska] = useState('');

  async function sacuvaj(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (salje) return;

    const forma = event.currentTarget;
    const podaci = new FormData(forma);
    const naziv = String(podaci.get('naziv')).trim();
    const uzrast = OPCIJE_UZRASTA.find(opcija => opcija.vrijednost === podaci.get('uzrast'));

    if (!naziv || !uzrast) {
      setGreska(naziv ? 'Odaberite uzrast igrice.' : 'Unesite naziv igrice.');
      return;
    }

    setGreska('');
    setSalje(true);
    try {
      const putanja = igricaZaUredjivanje ? `/api/igrice/${igricaZaUredjivanje.id}` : '/api/igrice';
      const odgovor = await posaljiAdminZahtjev(igricaZaUredjivanje ? 'PUT' : 'POST', putanja, {
        naziv,
        idKategorije: Number(podaci.get('idKategorije')),
        opis: String(podaci.get('opis')).trim() || null,
        status: podaci.has('aktivna') ? 'AKTIVNA'
          : igricaZaUredjivanje?.status === 'AKTIVNA' ? 'NEAKTIVNA'
            : igricaZaUredjivanje?.status ?? 'NACRT',
        minimalniUzrast: uzrast.minimalni,
        maksimalniUzrast: uzrast.maksimalni,
      });
      if (odgovor.status === 401 || odgovor.status === 403) {
        throw new Error('Provjerite administratorsku sesiju pa pokušajte ponovo.');
      }
      if (!odgovor.ok) {
        const problem: { detail?: string; greske?: Record<string, string> } | null =
          await odgovor.json().catch(() => null);
        throw new Error(
          (problem?.greske && Object.values(problem.greske).join(' ')) ||
          problem?.detail || 'Čuvanje igrice nije uspjelo. Pokušajte ponovo.',
        );
      }
      const igrica: Igrica = await odgovor.json();
      onKreirana(igrica);
      dijalog.current?.close();
    } catch (error) {
      setGreska(error instanceof Error ? error.message : 'Čuvanje igrice nije uspjelo.');
    } finally {
      setSalje(false);
    }
  }

  return <dialog
    ref={dijalog}
    className="admin-dijalog"
    aria-label={igricaZaUredjivanje ? 'Uredi igricu' : 'Nova igrica'}
    onCancel={(event) => { if (salje) event.preventDefault(); }}
    onClose={() => {
      dijalog.current?.querySelector('form')?.reset();
      setGreska('');
      onZatvori?.();
    }}
  >
    <h2>{igricaZaUredjivanje ? 'Uredi igricu' : 'Nova igrica'}</h2>
    <form onSubmit={sacuvaj}>
      <label>Naziv
        <input name="naziv" defaultValue={igricaZaUredjivanje?.naziv} required maxLength={200} autoFocus />
      </label>
      <label>Kategorija
      <select key={pocetnaKategorija ?? ''} name="idKategorije"
        defaultValue={igricaZaUredjivanje?.idKategorije ?? pocetnaKategorija ?? ''} required disabled={!kategorije?.length}>
        <option value="" disabled>Odaberite kategoriju</option>
        {kategorije?.map(({ id, naziv }) => <option key={id} value={id}>{naziv}</option>)}
      </select>
      </label>
      {greskaKategorija && <p className="error" role="alert">Kategorije se nisu učitale. Osvježite stranicu i pokušajte ponovo.</p>}
      {!greskaKategorija && kategorije === null && <p role="status">Učitavanje kategorija…</p>}
      {kategorije?.length === 0 && <p role="status">Za novu igricu potrebna je barem jedna kategorija.</p>}
      <label>Opis (opcionalno)
        <textarea name="opis" defaultValue={igricaZaUredjivanje?.opis ?? ''} rows={3} maxLength={2000} />
      </label>
      <label className="igrica-aktivna">
        <input name="aktivna" type="checkbox" defaultChecked={igricaZaUredjivanje?.status === 'AKTIVNA'} />
        Aktivna
      </label>
      <label>Uzrast
        <select name="uzrast" defaultValue={uzrastZaRaspon(igricaZaUredjivanje?.minimalniUzrast, igricaZaUredjivanje?.maksimalniUzrast)} required>
          <option value="" disabled>Odaberite uzrast</option>
          {OPCIJE_UZRASTA.map(opcija => <option key={opcija.vrijednost} value={opcija.vrijednost}>{opcija.naziv}</option>)}
        </select>
      </label>
      {greska && <p className="error" role="alert">{greska}</p>}
      <div className="nova-igrica-akcije">
        <button type="button" className="secondary" disabled={salje} onClick={() => dijalog.current?.close()}>Otkaži</button>
        <button type="submit" className="primary" disabled={salje || !kategorije?.length}>
          {salje ? 'Čuvanje…' : igricaZaUredjivanje ? 'Sačuvaj izmjene' : 'Sačuvaj igricu'}
        </button>
      </div>
    </form>
  </dialog>;
}
