# CuriosityCorner

## Tehnologije

- **Mobilna aplikacija:** React Native, Expo i TypeScript
- **Backend:** Java i Spring Boot
- **Admin frontend:** Vite
- **Baza podataka:** MySQL

## Uputstvo za pokretanje

Potrebni su Node.js i npm, JDK 21 i MySQL na `localhost:3306`.

### Baza podataka

U MySQL Workbenchu za novu bazu redom izvršiti:

1. `database/schema.sql`
2. `database/seed.sql`
3. `database/registracija-email.sql`

Za postojeću bazu izvrši samo `database/registracija-email.sql`. Migracija dodaje
potvrdu adrese i polja profila koja nedostaju. Postojeći korisnici potvrđuju
adresu kroz registraciju koristeći svoju trenutnu lozinku.

### Backend

Backend pokrenuti iz glavnog foldera projekta u Windows CMD terminalu. Unijeti vlastite podatke za MySQL:

```cmd
cd backend
set "DB_USERNAME=root"
set "DB_PASSWORD=ovdje_upisati_mysql_lozinku"
mvnw.cmd spring-boot:run
```

Backend je dostupan na `http://localhost:8080`.

Ako ga ponovo pokrećeš u novom CMD prozoru, ponovo postavi podatke za bazu.

Za MySQL na drugoj adresi ili portu možeš postaviti `DB_URL` na odgovarajući JDBC URL.

Za stvarno slanje koda podesi `SMTP_HOST`, `SMTP_USERNAME`, `SMTP_PASSWORD`
i `SMTP_FROM` prije pokretanja backenda. Zadane postavke koriste port 587,
SMTP autentifikaciju i STARTTLS. Ako servis koristi drugi port, podesi `SMTP_PORT`.
Za Expo Web lokalno koristi isti naziv hosta za frontend i API, npr. `localhost`
na oba porta. Dodatne origin adrese podesi kroz `MOBILE_WEB_ORIGINS`.

Na početnom ekranu odaberi **Registruj se**, potvrdi šestocifreni kod iz
e-maila, pa se prijavi istom adresom i lozinkom. Iz ekrana profila odaberi
**Kreiraj novi profil**. Nakon ponovne prijave aplikacija učitava profile i
njihove avatare iz baze.

### Admin frontend

Dok backend radi, otvori drugi terminal u glavnom folderu projekta:

```cmd
cd admin-frontend
npm.cmd install
npm.cmd run dev
```

`npm.cmd install` je potrebno pri prvom pokretanju ili nakon izmjene zavisnosti.

Otvori adresu koju Vite ispiše pod **Local**, obično `http://localhost:5173`.

Zaustavljanje: `Ctrl + C`.

### Mobilna aplikacija

Mobilnu aplikaciju pokrenuti u drugom terminalu iz glavnog foldera projekta:

```cmd
cd mobile
npm install
npm start
```

Za učitavanje kategorija i avatara na fizičkom telefonu postavi `EXPO_PUBLIC_API_URL=http://<Wi-Fi-IP-računara>:8080` u `mobile/.env.local` i restartuj Expo.

Telefon i računar treba da budu na istoj mreži.

Ako Expo web i backend pokrećeš na istom računaru, za kategorije možeš koristiti `http://localhost:8080`.

Za web verziju:

```cmd
npm run web
```

Zaustavljanje: `Ctrl + C`.

## API

Osnovna adresa je `http://localhost:8080`.

[Primjeri zahtjeva za mobilnu aplikaciju](docs/MOBILNA-API.md)

| Metoda | Putanja |
|---|---|
| GET | `/api/kategorije` |
| GET | `/api/kategorije/{id}` |
| POST | `/api/kategorije` |
| PUT | `/api/kategorije/{id}` |
| DELETE | `/api/kategorije/{id}` |
| GET | `/api/igrice` |
| GET | `/api/igrice/{id}` |
| POST | `/api/igrice` |
| PUT | `/api/igrice/{id}` |
| DELETE | `/api/igrice/{id}` |
| GET | `/api/nivoi` |
| GET | `/api/nivoi/{id}` |
| GET | `/api/nivoi/{idNivoa}/aktivnosti` |
| POST | `/api/nivoi` |
| PUT | `/api/nivoi/{id}` |
| DELETE | `/api/nivoi/{id}` |
| GET | `/api/aktivnosti` |
| GET | `/api/aktivnosti/{id}` |
| POST | `/api/aktivnosti` |
| PUT | `/api/aktivnosti/{id}` |
| DELETE | `/api/aktivnosti/{id}` |
| GET | `/api/tipovi-aktivnosti` |
| GET | `/api/sadrzaji` |
| GET | `/api/sadrzaji/{id}` |
| POST | `/api/sadrzaji` |
| PUT | `/api/sadrzaji/{id}` |
| DELETE | `/api/sadrzaji/{id}` |
| GET | `/api/avatari` |
| GET | `/api/avatari/{id}` |
| POST | `/api/avatari` |
| PUT | `/api/avatari/{id}` |
| DELETE | `/api/avatari/{id}` |
| GET | `/api/auth/csrf` |
| GET | `/api/auth/session` |
| POST | `/api/auth/login` |
| POST | `/api/auth/logout` |
| POST | `/api/registracija/email/posalji-kod` |
| POST | `/api/registracija/email/potvrdi-kod` |
| POST | `/api/registracija` ili `/api/igraci` |
| GET | `/api/igraci` |
| GET | `/api/igraci/{id}/igrice` |
| PUT | `/api/igraci/{id}/avatar` |
| GET | `/api/aktivnosti/{id}/memorija` |
| GET | `/api/aktivnosti/{id}/osmosmjerka` |
| POST | `/api/aktivnosti/{id}/osmosmjerka/provjera` |
| GET | `/api/aktivnosti/{id}/pitanje` |
| POST | `/api/aktivnosti/{id}/pitanje/provjera` |
| GET | `/api/aktivnosti/{id}/spajanje` |
| POST | `/api/aktivnosti/{id}/spajanje/provjera` |
| GET | `/api/aktivnosti/{id}/razvrstavanje` |
| POST | `/api/aktivnosti/{id}/razvrstavanje/provjera` |

### Autentifikacija, profili i trajni pokušaji

Mobilni korisnik prvo dobija CSRF token preko `GET /api/auth/csrf`, zatim šalje
`POST /api/auth/login` sa `email` i `lozinka`. Klijent mora sačuvati sesijski
kolačić i CSRF token za POST/PUT zahtjeve. `GET /api/auth/session` vraća trenutno
prijavljenog korisnika, a `POST /api/auth/logout` završava sesiju.

Registracija koristi dvije rute za potvrdu e-maila: `POST
/api/registracija/email/posalji-kod` šalje šestocifreni kod, a `POST
/api/registracija/email/potvrdi-kod` potvrđuje kod. Nakon potvrde se nalog kreira
preko `POST /api/registracija` (isti zahtjev prihvata i `POST /api/igraci`).
`GET /api/igraci` vraća profile korisnika, uključujući `grupaUzrasta`, a
`PUT /api/igraci/{id}/avatar` mijenja avatar izabranog profila. Za katalog
izabranog dječijeg profila koristi se `GET /api/igraci/{id}/igrice`. Backend
provjerava da profil pripada prijavljenom korisniku i vraća samo aktivne igre
čiji raspon `MinimalniUzrast`/`MaksimalniUzrast` odgovara uzrastu profila.

Admin pri unosu igre bira jednu od vrijednosti `4–5`, `6–7`, `8–9` ili
`10+ godina`. Dropdown se na serveru mapira na postojeće numeričke kolone
(`4–5` → `4`–`5`, `6–7` → `6`–`7`, `8–9` → `8`–`9`, `10+` → `10`–`99`),
pa za ovu promjenu nije potrebna migracija baze.

Nivo se pokreće sa `POST /api/pokusaji-igre` i tijelom
`{"idIgraca":5,"idIgrice":2,"idNivoa":8}`. Za svaku odabranu aktivnost zatim
se poziva `POST /api/pokusaji-igre/{id}/pokusaji-aktivnosti` sa
`{"idAktivnosti":11}`. Stanje se učitava preko `GET /api/pokusaji-igre/{id}` ili
`GET /api/pokusaji-aktivnosti/{id}`. Nivo se može završiti sa
`POST /api/pokusaji-igre/{id}/zavrsetak`, a napustiti sa
`POST /api/pokusaji-igre/{id}/prekid`. Prekid ne briše do tada osvojene bodove.

Rute za trajno čuvanje pojedinačnih aktivnosti su:

| Aktivnost | Rute |
|---|---|
| Zajedničko stanje | `GET /api/pokusaji-aktivnosti/{id}`, `GET /api/pokusaji-aktivnosti/{id}/pitanje`, `POST /api/pokusaji-aktivnosti/{id}/odgovori` |
| Memorija | `GET /api/pokusaji-aktivnosti/{id}/memorija`, `POST /api/pokusaji-aktivnosti/{id}/memorija/potezi`, `POST /api/pokusaji-aktivnosti/{id}/memorija/rezultat` |
| Osmosmjerka | `GET /api/pokusaji-aktivnosti/{id}/osmosmjerka`, `POST /api/pokusaji-aktivnosti/{id}/osmosmjerka/potezi`, `POST /api/pokusaji-aktivnosti/{id}/osmosmjerka/zavrsetak`, `POST /api/pokusaji-aktivnosti/{id}/osmosmjerka/rezultat` |
| Spajanje | `POST /api/pokusaji-aktivnosti/{id}/spajanje/potezi` |
| Razvrstavanje | `POST /api/pokusaji-aktivnosti/{id}/razvrstavanje/potezi` |
| Slaganje slova | `GET /api/pokusaji-aktivnosti/{id}/slaganje-slova`, `POST /api/pokusaji-aktivnosti/{id}/slova` |
| Bajka | `GET /api/pokusaji-aktivnosti/{id}/bajka`, `PUT /api/pokusaji-aktivnosti/{id}/pregled-bajke`, `POST /api/pokusaji-aktivnosti/{id}/zavrsetak-bajke` |

### Bodovi i rezultati

Svaki novi potez dobija `idZahtjeva` (UUID). Ako se isti zahtjev ponovi zbog
mreže, server vraća već sačuvani rezultat i ne dodaje bodove drugi put.
`osvojeniBodovi` se upisuju u pokušaj aktivnosti, a zbir aktivnosti u pokušaj
nivoa. Ako se isti nivo ili aktivnost odigra više puta, za napredak se koristi
najbolji rezultat (`MAX`) za tu aktivnost/nivo, a ne zbir ponovljenih pokušaja.
Zato se djelimični rezultat, prekid nivoa i izlazak iz aplikacije čuvaju i nakon
ponovne prijave.

Za ekran napretka koriste se:

| Metoda | Putanja | Opis |
|---|---|---|
| GET | `/api/igraci/{id}/napredak` | Najbolji bodovi po završenom nivou i ukupni napredak profila. |
| GET | `/api/igraci/{id}/pokusaji-igre` | Historija pokušaja nivoa, uključujući status i osvojene bodove. |
| GET | `/api/igraci/{id}/rezultati-aktivnosti` | Sažetak rezultata po aktivnostima za izabrani profil. |
| GET | `/api/pokusaji-igre/igraci/{igrac}/memorija/{aktivnost}/rekord` | Najkraće vrijeme uspješnog pokušaja memorije. |

Rezultat memorije i osmosmjerke može se poslati i kao završni sažetak. Za
memoriju se šalju pronađene kartice, a za osmosmjerku pronađene riječi. Server
računa srazmjerni dio maksimalnih bodova i završava pokušaj, pa se i djelimični
rezultati vide u napretku.

Za igre sa statusom `AKTIVNA`, mobilna aplikacija poziva `GET /api/aktivnosti/{id}/spajanje` pri otvaranju aktivnosti.

Odgovor sadrži liste ID-eva `lijevo` i `desno`.

Za provjeru odabranog para šalje `idLijevogSadrzaja` i `idDesnogSadrzaja` na `POST /api/aktivnosti/{id}/spajanje/provjera` i dobija polje `tacan`.

Provjera trenutno ne bilježi pokušaje ni bodove.

[Primjeri za mobilnu aplikaciju](docs/MOBILNA-API.md#spajanje)

Za pitanje, mobilna aplikacija poziva `GET /api/aktivnosti/{id}/pitanje`.

Odgovor sadrži ID pitanja i ponuđene odgovore bez oznake tačnog odgovora.

Provjera šalje:

```json
{
  "idIzabranogOdgovora": 7
}
```

na `POST /api/aktivnosti/{id}/pitanje/provjera`, koji vraća `tacan` i opcionalno objašnjenje.

Ova privremena provjera ne bilježi pokušaje ni bodove.

### Administracija aktivnosti

| Metoda | Putanja |
|---|---|
| GET | `/api/igraci/{id}/napredak` |
| GET | `/api/igraci/{id}/pokusaji-igre` |
| GET | `/api/pokusaji-aktivnosti/{id}` |
| POST | `/api/pokusaji-aktivnosti/{id}/preskoci` |
| GET | `/api/pokusaji-aktivnosti/{id}/pitanje` |
| POST | `/api/pokusaji-aktivnosti/{id}/odgovori` |
| POST | `/api/pokusaji-igre` |
| GET | `/api/pokusaji-igre/{id}` |
| POST | `/api/pokusaji-igre/{id}/pokusaji-aktivnosti` |
| POST | `/api/pokusaji-igre/{id}/zavrsetak` |
| POST | `/api/pokusaji-igre/{id}/prekid` |
| POST | `/api/registracija` |
| GET | `/api/admin/aktivnosti/{id}/memorija` |
| PUT | `/api/admin/aktivnosti/{id}/memorija` |
| POST | `/api/admin/aktivnosti/memorije` |
| PUT | `/api/admin/aktivnosti/memorije/{id}` |
| GET | `/api/admin/aktivnosti/{id}/spajanje` |
| GET | `/api/admin/aktivnosti/{id}/spajanje/pregled` |
| PUT | `/api/admin/aktivnosti/{id}/spajanje` |
| POST | `/api/admin/aktivnosti/spajanja` |
| PUT | `/api/admin/aktivnosti/spajanja/{id}` |
| GET | `/api/admin/aktivnosti/{id}/razvrstavanje` |
| PUT | `/api/admin/aktivnosti/{id}/razvrstavanje` |
| POST | `/api/admin/aktivnosti/razvrstavanja` |
| PUT | `/api/admin/aktivnosti/razvrstavanja/{id}` |
| GET | `/api/admin/aktivnosti/{id}/pitanje` |
| PUT | `/api/admin/aktivnosti/{id}/pitanje` |
| POST | `/api/admin/aktivnosti/pitanja` |
| PUT | `/api/admin/aktivnosti/pitanja/{id}` |
| GET | `/api/admin/aktivnosti/{id}/slaganje-slova` |
| PUT | `/api/admin/aktivnosti/{id}/slaganje-slova` |
| POST | `/api/admin/aktivnosti/slaganja-slova` |
| PUT | `/api/admin/aktivnosti/slaganja-slova/{id}` |
| GET | `/api/admin/aktivnosti/{id}/bajka` |
| PUT | `/api/admin/aktivnosti/{id}/bajka` |
| POST | `/api/admin/aktivnosti/bajke` |
| PUT | `/api/admin/aktivnosti/bajke/{id}` |
| GET | `/api/admin/aktivnosti/{id}/osmosmjerka` |
| PUT | `/api/admin/aktivnosti/{id}/osmosmjerka` |
| POST | `/api/admin/aktivnosti/osmosmjerke` |
| PUT | `/api/admin/aktivnosti/osmosmjerke/{id}` |
| GET | `/api/admin/auth/csrf` |
| POST | `/api/admin/auth/login` |
| GET | `/api/admin/auth/me` |
| POST | `/api/admin/auth/logout` |
| GET | `/api/admin/recenzije` |
| PUT | `/api/admin/recenzije/{id}/odgovor` |
| DELETE | `/api/admin/recenzije/{id}/odgovor` |
| POST | `/api/admin/fajlovi` |
| POST | `/api/admin/fajlovi/audio` |
| GET | `/api/fajlovi/{naziv}` |

## Podjela rada

[Zaduženja za pet osoba i API primjeri](docs/DOGOVOR.md)

## Autori

- Stanislava Duvnjak
- Jelica Vučić
- Milica Moravac
- Milica Travar
- Tamara Pekez
