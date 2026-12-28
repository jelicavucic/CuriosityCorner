# Dva pisma u admin panelu i API-ju

Mobilni klijent pamti izbor po uređaju. Prvi izbor je latinica. Tekstove interfejsa čita iz `mobile/src/rjecnik.ts`. Sadržaj sa servera prikazuje bez konverzije.

## 1. Baza i migracija

U `database/schema.sql` provjeri postojeća polja. Za instaliranu bazu napravi migraciju. Zadrži postojeća polja za latinicu ako su podaci zaista latinični. Dodaj ćirilična polja istih tipova i dužina uz utf8mb4.

| Tabela | Nova polja |
| --- | --- |
| kategorija, igrica | NazivCirilica, OpisCirilica |
| nivo | NazivCirilica |
| bajka | NaslovCirilica, TekstCirilica |
| slaganje_slova | CiljniTekstCirilica |

Zadrži isti ID, redoslijed, veze, bodove i zajedničke medijske datoteke. U prvoj migraciji dozvoli NULL. Pregledaj postojeće zapise, generiši drugu verziju i provjeri je prije objave. Dok traje migracija, vrati latinicu za cijeli zapis ako nedostaje obavezno ćirilično polje. Za nove objave zahtijevaj oba pisma za sva obavezna polja. Za opcionalni opis dozvoli oba prazna.

## 2. Admin forme

U `admin-frontend/src` uvedi zajedničko polje sa dva unosa. Primijeni ga u sljedećim datotekama.

- `sekcije/kategorije.tsx` za naziv i opis
- `igrice/igrice.tsx`, `igrice/detalji-igrice.tsx` i `igrice/nivoi.tsx` za igrice i nivoe
- `aktivnosti/forme/forma-tekstualne-aktivnosti.tsx` za bajke i slaganje slova

Proširi admin tipove, učitavanje, kreiranje i izmjenu. Primjer tijela zahtjeva za naziv i opis uz postojeća ostala polja

```json
{
  "naziv": "Bajke",
  "nazivCirilica": "Бајке",
  "opis": "Čitaj i slušaj.",
  "opisCirilica": "Читај и слушај."
}
```

Dugme **Generiši ćirilicu** popunjava drugo polje. Obradi dž, lj i nj prije pojedinačnih slova, uključujući velika slova. Sačuvaj razmake, pasuse, brojeve i interpunkciju. Preskoči URL-ove. Provjeri riječi poput injekcija → инјекција i nadživjeti → надживјети. Omogući ručnu ispravku. Prije zamjene postojećeg unosa zatraži potvrdu. Ako se latinica naknadno promijeni, označi da ćirilicu treba pregledati. Sačuvaj obje verzije u istoj transakciji.

## 3. Backend za mobilni klijent

Prihvati `?pismo=latinica` ili `?pismo=cirilica`. Bez parametra zadrži postojeće ponašanje za stare klijente. Za druge vrijednosti vrati HTTP 400. Admin pri uređivanju mora dobiti oba pisma. Mobilni odgovor zadržava postojeća imena polja.

| Metoda i putanja | Polja na odabranom pismu |
| --- | --- |
| GET /api/kategorije | naziv, opis |
| GET /api/igrice | naziv, opis |
| GET /api/nivoi | naziv |
| GET /api/pokusaji-aktivnosti/{id}/bajka | naslov, tekst |
| GET /api/pokusaji-aktivnosti/{id}/slaganje-slova | ponudjenaSlova, potvrdjenaSlova[].znak i odgovarajuće dužine |
| POST /api/pokusaji-aktivnosti/{id}/slova | provjera izabraniZnak i vraćanje potvrdjenaSlova na istom pismu |

Za slaganje slova koristi iste logičke pozicije u oba pisma. Npr. LJ, U, B, A, V odgovara Љ, У, Б, А, В. Sačuvaj eksplicitno uparene pločice za dvosmislene riječi. Validiraj raspored prije objave. Potvrđena polja i bodove veži za pokušaj i poziciju. Promjena pisma ne smije resetovati napredak ni ponovo dodijeliti bodove. Ciljni tekst ostaje na serveru.

## 4. Provjera

Ponovo pokreni Metro nakon izmjene konfiguracije. Otvori `/bajka-citanje?probno=1` i `/slaganje-slova?probno=1`. Promijeni pismo poslije prvog tačnog slova i ponovo pokreni aplikaciju da provjeriš pamćenje izbora. Na serveru objavi kategoriju s ručno ispravljenom ćirilicom i provjeri da oba GET zahtjeva vraćaju isti ID i odgovarajući naziv.
