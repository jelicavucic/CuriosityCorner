import { useEffect, useRef, useState, type Ref } from 'react';
import { UserRound, Smile, X } from 'lucide-react';

type Nalog = { id: number; email: string; korisnickoIme?: string | null; brojProfila: number };
type Dijete = { id: number; ime: string; uzrast: string | null };
const uzrasti: Record<string, string> = {
  '4_5': '4–5 godina', '6_7': '6–7 godina', '8_9': '8–9 godina', '10_PLUS': '10+ godina',
};

function nazivNaloga(nalog: Nalog) {
  const ime = nalog.korisnickoIme?.trim();
  // Registracija e-mailom automatski upisuje prvih 20 znakova UUID-a.
  return ime && !/^[a-f0-9]{20}$/i.test(ime) ? ime : nalog.email.split('@')[0];
}

function Lista<T>({ putanja, prikazi }: { putanja: string; prikazi: (lista: T[]) => React.ReactNode }) {
  const [lista, setLista] = useState<T[]>();
  const [greska, setGreska] = useState(false);
  const [pokusaj, setPokusaj] = useState(0);
  useEffect(() => {
    const zahtjev = new AbortController();
    const { signal } = zahtjev;
    fetch('/api/admin/korisnici' + putanja, { signal, cache: 'no-store' })
      .then(async odgovor => {
        if (!odgovor.ok) throw new Error();
        const podaci = await odgovor.json();
        if (!Array.isArray(podaci)) throw new Error();
        if (!signal.aborted) setLista(podaci);
      })
      .catch(() => { if (!signal.aborted) setGreska(true); });
    return () => zahtjev.abort();
  }, [putanja, pokusaj]);
  if (greska) return <p role="alert">Učitavanje nije uspjelo. <button className="secondary"
    onClick={() => { setGreska(false); setPokusaj(p => p + 1); }}>Pokušaj ponovo</button></p>;
  return lista ? prikazi(lista) : <p role="status">Učitavanje…</p>;
}

export function Korisnici({ naslovPrikaza }: { naslovPrikaza: Ref<HTMLHeadingElement> }) {
  const [nalog, odaberi] = useState<Nalog>();
  const prozor = useRef<HTMLDialogElement>(null);
  return <section className="recenzije">
    <header className="recenzije-zaglavlje"><h1 tabIndex={-1} ref={naslovPrikaza}>Korisnici</h1></header>
    <Lista<Nalog> putanja="" prikazi={lista => !lista.length ? <p>Još nema naloga.</p> :
      <div className="nalozi">{lista.map(n => <button key={n.id} className="nalog" aria-haspopup="dialog"
        onClick={() => { odaberi(n); prozor.current?.showModal(); }}>
        <span className="nalog-ikona"><UserRound size={28} aria-hidden="true" /></span>
        <strong>{nazivNaloga(n)}</strong>
        <span>{n.email}</span>
        <span className="nalog-profili">Broj dječijih profila: {n.brojProfila}</span>
      </button>)}</div>} />
    <dialog className="djeca" ref={prozor} aria-labelledby="naslov-djece" onClose={() => odaberi(undefined)}>
      <button className="secondary" aria-label="Zatvori" onClick={() => prozor.current?.close()}><X size={18} /></button>
      <h2 id="naslov-djece">Dječiji profili</h2><p>{nalog?.email}</p>
      {nalog && <Lista<Dijete> key={nalog.id} putanja={'/' + nalog.id + '/djeca'}
        prikazi={lista => !lista.length ? <p>Ovaj nalog još nema dječijih profila.</p> :
          lista.map(d => <article key={d.id}><Smile aria-hidden="true" /><strong>{d.ime}</strong>
            <span>{(d.uzrast && uzrasti[d.uzrast]) || 'Uzrast nije naveden'}</span></article>)} />}
    </dialog>
  </section>;
}

