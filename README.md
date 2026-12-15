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
| GET | `/api/aktivnosti/{id}/memorija` |
| GET | `/api/aktivnosti/{id}/pitanje` |
| POST | `/api/aktivnosti/{id}/pitanje/provjera` |
| GET | `/api/aktivnosti/{id}/spajanje` |
| POST | `/api/aktivnosti/{id}/spajanje/provjera` |
| GET | `/api/aktivnosti/{id}/razvrstavanje` |
| POST | `/api/aktivnosti/{id}/razvrstavanje/provjera` |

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