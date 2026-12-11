// Mreža se mijenja samo za ovaj pokušaj; konfiguracija u bazi ostaje ista.
export function napraviProbnuMrezu(redovi: number, kolone: number, rijeci: string[]): string[][] | null {
  const smjerovi = [-1, 0, 1].flatMap(dr => [-1, 0, 1].map(dk => [dr, dk] as const)).filter(([dr, dk]) => dr !== 0 || dk !== 0);
  const abeceda = Array.from('ABCČĆDĐEFGHIJKLMNOPRSŠTUVZŽ');
  const rijeciSaSlovima = rijeci.map(r => ({ slova: r.toLocaleUpperCase().normalize('NFC').match(/DŽ|LJ|NJ|\p{L}/gu) ?? [] })).sort((a, b) => b.slova.length - a.slova.length);
  if (!redovi || !kolone || !rijeci.length || rijeciSaSlovima.some(r => !r.slova.length)) return null;
  for (let pokusaj = 0; pokusaj < 30; pokusaj++) {
    const mreza = Array.from({ length: redovi }, () => Array<string>(kolone).fill(''));
    const putanje = new Set<string>();
    let postavljeno = 0;
    for (const { slova } of rijeciSaSlovima) {
      const kandidati: { red: number; kolona: number; dr: number; dk: number; kljuc: string }[] = [];
      for (let red = 0; red < redovi; red++) for (let kolona = 0; kolona < kolone; kolona++) for (const [dr, dk] of (slova.length === 1 ? [[0, 0] as const] : smjerovi)) {
        const kr = red + (slova.length - 1) * dr, kk = kolona + (slova.length - 1) * dk;
        if (kr < 0 || kr >= redovi || kk < 0 || kk >= kolone) continue;
        const kljuc = [red * kolone + kolona, kr * kolone + kk].sort((a, b) => a - b).join(':');
        if (!putanje.has(kljuc) && slova.every((s, i) => !mreza[red + i * dr][kolona + i * dk] || mreza[red + i * dr][kolona + i * dk] === s)) kandidati.push({ red, kolona, dr, dk, kljuc });
      }
      if (!kandidati.length) break;
      const izbor = kandidati[Math.floor(Math.random() * kandidati.length)];
      slova.forEach((slovo, i) => { mreza[izbor.red + i * izbor.dr][izbor.kolona + i * izbor.dk] = slovo; });
      putanje.add(izbor.kljuc);
      postavljeno++;
    }
    if (postavljeno === rijeci.length) return mreza.map(red => red.map(s => s || abeceda[Math.floor(Math.random() * abeceda.length)]));
  }
  return null;
}
