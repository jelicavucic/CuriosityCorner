# Kako mobilna aplikacija komunicira s backendom

Kad dijete otvori ekran kategorija, mobilna aplikacija pošalje HTTP zahtjev Spring Bootu. Spring pročita podatke iz MySQL-a i vrati JSON. Ekran od tog JSON-a napravi kartice. Kad dijete dodirne karticu, ekran koristi njen `id` da izabere podatke za sljedeći ekran.

Primjer toka: **telefon → HTTP zahtjev → Spring Boot → MySQL → JSON odgovor → prikaz na telefonu**.

## Prvi zahtjev

Pokrenite MySQL i Spring Boot prema [README-u](../README.md). Na fizičkom telefonu i računaru koristite istu lokalnu mrežu. U CMD-u na računaru pokrenite `ipconfig` i pronađite IPv4 adresu mrežnog adaptera koji koristite. U `mobile/.env.local` upišite tu adresu, na primjer:

```dotenv
EXPO_PUBLIC_API_URL=http://192.168.1.20:8080
```

Ponovo učitajte Expo aplikaciju nakon promjene. `localhost` na telefonu označava sam telefon. Za web na računaru na kojem je pokrenut Spring Boot adresa backenda može biti `http://localhost:8080`. Ako web konzola prijavi CORS grešku, provjerite s osobom zaduženom za backend treba li dozvoliti adresu s koje se otvara Expo web. Vrijednosti `EXPO_PUBLIC_*` ulaze u klijentski kod, zato u njih ne stavljajte lozinke i tokene. [Expo dokumentacija za varijable okruženja](https://docs.expo.dev/guides/environment-variables/)

Za početak otvorite `http://192.168.1.20:8080/api/kategorije` u pregledniku telefona, uz svoju IP adresu. Ako dobijete JSON, telefon može doći do backenda. Ako dobijete `[]`, zahtjev je prošao i lista je prazna.

```http
GET /api/kategorije
Accept: application/json
```

Primjer odgovora `200 OK`:

```json
[
  {
    "id": 3,
    "naziv": "Životinje",
    "opis": "Igre o životinjama",
    "idNadkategorije": null
  }
]
```

## Primjer u TypeScriptu

Ovaj primjer se može pozvati iz ekrana kategorija. Dok zahtjev traje, prikažite indikator učitavanja. Kad uspije, prikažite listu ili poruku da je lista prazna. Ako ne uspije, prikažite poruku i omogućite ponovni pokušaj.

```ts
type Kategorija = {
  id: number
  naziv: string
  opis: string | null
  idNadkategorije: number | null
}

async function ucitajKategorije(): Promise<Kategorija[]> {
  const adresa = process.env.EXPO_PUBLIC_API_URL
  if (!adresa) {
    throw new Error('Nedostaje adresa backenda.')
  }

  const odgovor = await fetch(`${adresa}/api/kategorije`, {
    headers: { Accept: 'application/json' },
  })

  if (!odgovor.ok) {
    throw new Error(`Učitavanje kategorija nije uspjelo (HTTP ${odgovor.status}).`)
  }

  return odgovor.json()
}
```

## Rute za izbor igre koje već rade

| Zahtjev | Šta ekran radi s odgovorom |
| --- | --- |
| `GET /api/kategorije` | Prikaže kategorije i zapamti `id` izabrane kartice. |
| `GET /api/igrice` | Prikaže igrice čiji je `idKategorije` jednak izabranom ID-u kategorije. |
| `GET /api/nivoi` | Prikaže nivoe čiji je `idIgrice` jednak izabranom ID-u igrice. |
| `GET /api/aktivnosti` | Filtrira po `idNivoa` i poreda aktivnosti po `redniBroj`. |
| `GET /api/tipovi-aktivnosti` | Poveže `aktivnost.idTipa` s tipom i prema njegovoj `oznaka` odabere ekran, npr. `pitanje` ili `osmosmjerka`. |

Ove rute trenutno vraćaju liste za filtriranje u aplikaciji. Na primjer, ako je ID kategorije `3`, iz odgovora na `GET /api/igrice` uzmite `igrice.filter(igrica => igrica.idKategorije === 3)`. U aplikaciji koristite ID dobijen iz odgovora za odabranu karticu. Slike koje su već uz ekran mogu se i dalje učitavati iz lokalnih fajlova.

## Pokušaji i napredak

Sve rute u ovoj sekciji zahtijevaju Spring Security identitet običnog korisnika s ulogom ROLE_KORISNIK. Buduća mobilna prijava treba postaviti principal MobilniKorisnik s ID-em naloga iz baze i dogovoriti prijenos sesije ili tokena s klijentom. Za sesiju se zadržava CSRF zaštita pri upisu. ID igrača u zahtjevu služi za izbor profila. Server provjerava vlasništvo i za tuđi profil ili pokušaj vraća 404. Bez mobilnog identiteta zahtjevi su odbijeni.

| Primjer zahtjeva | Uspješan odgovor |
| --- | --- |
| POST /api/pokusaji-igre s JSON-om `{"idIgraca":5,"idIgrice":2,"idNivoa":8}` | 201, pokušaj igre G u nastavku |
| POST /api/pokusaji-igre/30/pokusaji-aktivnosti s `{"idAktivnosti":11}` | 201, pokušaj aktivnosti A u nastavku |
| GET /api/pokusaji-igre/30 | 200, G s listom započetih aktivnosti |
| GET /api/pokusaji-aktivnosti/24 | 200, A sa sačuvanim potezima |
| POST /api/pokusaji-igre/30/zavrsetak bez tijela | 200, G sa statusom ZAVRSEN i konačnim bodovima |
| POST /api/pokusaji-igre/30/prekid bez tijela | 200, G sa statusom PREKINUT i dotad osvojenim bodovima |
| GET /api/igraci/5/pokusaji-igre | 200, niz sažetaka G s praznim poljem aktivnosti, najnoviji prvo |
| GET /api/igraci/5/napredak | 200, `{"idIgraca":5,"brojZavrsenihNivoa":1,"ukupniBodovi":10,"nivoi":[{"idIgrice":2,"idNivoa":8,"najboljiBodovi":10}]}` |

ID 30 označava pokušaj nivoa, ID 24 pokušaj aktivnosti, a ID 5 dječiji profil. Za JSON upise šaljite Content-Type application/json.

Primjer G pri početku:

```json
{"id":30,"idIgraca":5,"idIgrice":2,"idNivoa":8,"status":"U_TOKU","vrijemePocetka":"2026-11-29T10:00:00","vrijemeZavrsetka":null,"osvojeniBodovi":0,"maksimalniBodovi":10,"aktivnosti":[]}
```

Primjer A pri početku:

```json
{"id":24,"idPokusajaIgre":30,"idAktivnosti":11,"redniBrojPokusaja":1,"status":"U_TOKU","vrijemePocetka":"2026-11-29T10:00:10","vrijemeZavrsetka":null,"tacno":null,"osvojeniBodovi":0,"potezi":[]}
```

Za nastavak učitaj isti ID pokušaja igre ili ga pronađi u historiji. Ponovljeni početak iste aktivnosti vraća otvoreni pokušaj. Nova aktivnost nakon zatvaranja pokušaja igre i novi potez u zatvorenom pokušaju vraćaju 409.

**Za potvrdu s timom.** Trenutno završetak traži završen pokušaj svake aktivnosti nivoa, uključujući netačne rezultate. Bodovi nivoa su zbir najboljeg rezultata po aktivnosti. Napredak je zbir najboljih bodova po završenom nivou i broj različitih završenih nivoa. Tim treba potvrditi prikaz napretka, pravilo otključavanja i treba li za završetak tražiti tačnost ili minimalan broj bodova.

### Primjer integracije za pitanje

`GET /api/pokusaji-aktivnosti/24/pitanje` vraća `{"idSadrzaja":1,"odgovori":[{"id":7,"idSadrzaja":2}]}`. Sadržaj učitaj preko postojećih ruta. Pošalji `POST /api/pokusaji-aktivnosti/24/odgovori` s `{"idZahtjeva":"a273050e-4b3a-47a4-941e-825242198a2d","idIzabranogOdgovora":7}`. Primjer odgovora 200:

```json
{"idZahtjeva":"a273050e-4b3a-47a4-941e-825242198a2d","vrsta":"odgovori","sadrzaj":"7","tacno":true,"dodijeljeniBodovi":10,"osvojeniBodovi":10,"zavrsena":true}
```

Ponovi isti UUID i sadržaj pri mrežnom retryju. Server vraća isti sačuvani odgovor. Isti UUID unutar istog pokušaja aktivnosti s izmijenjenim sadržajem ili drugom vrstom poteza daje 409. GET stanja vraća poteze redom upisa. Primjer pitanja daje bodove konfigurirane na aktivnosti za tačan odgovor i završava jedan pokušaj aktivnosti po odgovoru. Potvrda pravila i probni tok s Osobom 2 još su potrebni.

Servis igre poziva `PokusajAktivnostiService.evidentirajPotez` kao ulaz u transakciju, s ID-em pokušaja, UUID-om, vrstom, kanonskim sadržajem i funkcijom za serversku provjeru. Funkcija se izvršava nakon provjere vlasništva i zaključavanja pokušaja, samo za novi potez. Za igre s više poteza funkcija smije čitati prethodne poteze i spremiti stanje u istoj transakciji. Vratite tačnost, dodijeljene bodove i oznaku završetka aktivnosti.

Prije pokretanja novih ruta primijenite blok za `potez_aktivnosti` na kraju `database/schema.sql`. Dodatna tabela trajno čuva sadržaj i rezultat zahtjeva, a jedinstveni ključ sprečava duplikate. Postojeći pokušaji i rezultati ostaju sačuvani.

### Probni završni rezultati memorije i osmosmjerke

Ove rute koriste isti mobilni identitet, provjeru vlasništva i CSRF pravila kao ostale rute pokušaja. ID u adresi je ID pokušaja aktivnosti, ne ID konfiguracije aktivnosti.

- `POST /api/pokusaji-aktivnosti/{id}/memorija/rezultat`: tijelo `{"idZahtjeva":"a273050e-4b3a-47a4-941e-825242198a2d","pronadjeniId":[1,2]}` sadrži ID-jeve svih kartica te aktivnosti. Ako su sve prijavljene, aktivnost dobija puni broj bodova konfiguriran na aktivnosti.
- `POST /api/pokusaji-aktivnosti/{id}/osmosmjerka/rezultat`: isto tijelo, ali ID-jevi se odnose na pronađene riječi. Prazna lista predstavlja 0%. Djelimični rezultat završava pokušaj i donosi cijeli dio od `maksimalniBodovi * brojPronadjenih / ukupno`.
- `GET /api/pokusaji-igre/igraci/{igrac}/memorija/{aktivnost}/rekord`: odgovor `{"vrijemeUMilisekundama":12345}` predstavlja najkraći uspješan pokušaj te aktivnosti za navedeni profil; `null` znači da rekorda još nema. Vrijeme se računa iz serverskih vremena početka i završetka.

Za ponovljeni mrežni zahtjev koristi isti UUID i istu listu ID-jeva. Ne upisuju se pojedinačni potezi, nego jedan završni sažetak u postojeću tabelu `potez_aktivnosti`. **Ograničenje probnog pristupa:** server provjerava pripadnost ID-jeva i da nema duplikata, ali ne može dokazati da je dijete zaista pronašlo kartice ili riječi: klijent prijavljuje konačni skup. Prije produkcijske upotrebe tim treba odlučiti kako server provjerava igru uz dogovor da se ne čuvaju svi potezi.

Mobilna aplikacija još ne šalje ove zahtjeve: potrebna je stvarna korisnička prijava i povezivanje odabranog profila sa serverskim identitetom. Rezultati prikazani u aplikaciji su i dalje probni i ne čuvaju se.

### Spajanje

Za konfigurirano Spajanje u igrici sa statusom `AKTIVNA` već se mogu koristiti ove rute. `{id}` je ID aktivnosti.

- `GET /api/aktivnosti/{id}/spajanje` vraća dvije liste ID-jeva sadržaja, npr. `{"lijevo":[12,14],"desno":[25,21]}`. Učitaj raspored jednom pri ulasku na ekran. Desna lista se nasumično raspoređuje na serveru ako je administrator uključio tu opciju.
- Učitaj pojedinačne stavke preko `GET /api/sadrzaji/{id}` i prikaži `tekst` i/ili sliku s adrese `putanjaSlike` na backendu.
- Za potez pošalji `POST /api/aktivnosti/{id}/spajanje/provjera` sa JSON tijelom `{"idLijevogSadrzaja":12,"idDesnogSadrzaja":21}`. Odgovor je `{"tacan":true}` ili `{"tacan":false}`. Mobilni ekran pamti potvrđene spojeve dok je otvoren. Provjera para trenutno ne upisuje pokušaje ni bodove.

Za ekrane za igranje koristite podatke iz API-ja za igranje. Rute pod `/api/admin/` služe admin panelu i mogu sadržati rješenja, uključujući tačne odgovore i koordinate skrivenih riječi. Primjeri javnih GET zahtjeva iz ovog vodiča rade bez admin sesije i CSRF tokena.

### Osmosmjerka

Mreža u admin panelu služi kao pregled. Na mobilnom ekranu prikažite dobijenu mrežu kao pločice sa slovima i bojama usklađenim s ostatkom aplikacije. Svaka ćelija iz mreže je jedna pločica, pa se `LJ`, `NJ` i `DŽ` prikazuju zajedno kad ih mreža pošalje kao jednu ćeliju.

Dok dijete prevlači prstom, privremeno označite pločice na izabranoj putanji. Riječi se mogu birati vodoravno, uspravno ili dijagonalno, u oba smjera. Nakon potvrde ispravnog poteza ostavite riječ obojenu u mreži i označite je kvačicom na listi traženih riječi. Pronađene riječi mogu imati različite boje. Za mobilni prikaz koristite podatke iz API-ja za igranje kad ruta bude dostupna.

### Bajka

Prikažite bajku kao slikovnicu. Na prvoj stranici prikažite naslov i naslovnu sliku ako postoji. Na telefonu neka se vidi jedna stranica odjednom, s dovoljno prostora oko teksta i velikim slovima za čitanje.

Tekst iz bajke podijelite na stranice po odlomcima, a duže odlomke po rečenicama. Prilagodite količinu teksta veličini ekrana i ostavite mogućnost skrolovanja ako se tekst prikazuje većim fontom. Dijete može prevući prstom ulijevo za sljedeću stranicu i udesno za prethodnu. Dodajte dugmad **Prethodna** i **Sljedeća** kao drugi način listanja i prikažite broj stranice, npr. **2 od 5**.

Ako bajka ima audio zapis, ponudite dugme **Slušaj bajku** s kontrolom za pauzu. Audio može nastaviti dok dijete lista. Za ovaj prikaz dovoljan je jedan naslov, tekst i opcionalna naslovna slika i audio. Stranice oblikuje mobilni ekran iz dobijenog teksta kada podaci za igranje budu dostupni.

## Kad zahtjev zapne

| Šta se desi | Šta prvo provjeriti |
| --- | --- |
| Nema HTTP odgovora | Spring Boot radi, IP adresa je tačna i telefon može otvoriti istu rutu u pregledniku. |
| `400` | Provjerite nazive, tipove i obavezna JSON polja. API može vratiti objašnjenje u `detail` ili greške polja u `greske`. |
| `401` ili `403` | Provjerite da li ekran koristi odgovarajuću rutu i da li ona traži prijavu ili dodatno zaglavlje. |
| `404` | Provjerite putanju, ID i da li je ruta već implementirana. |

Kad prijavljujete problem, navedite HTTP metodu, putanju, status i tijelo odgovora. Izostavite lozinke, kolačiće i tokene.
