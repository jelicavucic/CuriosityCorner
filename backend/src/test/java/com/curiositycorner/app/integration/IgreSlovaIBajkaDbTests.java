package com.curiositycorner.app.integration;

import com.curiositycorner.app.config.MobilniKorisnik;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfSystemProperty;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;

import java.util.List;
import java.util.UUID;
import java.util.regex.Pattern;

import static org.hamcrest.Matchers.hasSize;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Tok slaganja slova i bajke kroz prave rute, servise i MySQL, s postavljenim mobilnim korisnikom.
 * Svaki test se na kraju poništava (rollback), pa ne ostavlja podatke u bazi.
 *
 * Pokretanje (potrebna MySQL baza iz schema.sql + seed.sql, bez nje se testovi preskaču):
 *   mvnw.cmd -Dcc.dbTest=true -Dtest=IgreSlovaIBajkaDbTests test
 * Potrebna je zavisnost spring-security-test (test scope), ako je projekat još nema.
 */
@SpringBootTest
@Transactional
@EnabledIfSystemProperty(named = "cc.dbTest", matches = "true")
class IgreSlovaIBajkaDbTests {
    @Autowired WebApplicationContext kontekst;
    @Autowired JdbcTemplate baza;

    MockMvc mvc;
    long idKorisnika;
    long idIgraca;
    long idIgrice;

    @BeforeEach
    void postavi() {
        mvc = MockMvcBuilders.webAppContextSetup(kontekst).apply(springSecurity()).build();
        idKorisnika = noviKorisnik();
        idIgraca = unesi("INSERT INTO igrac (Ime, GrupaUzrasta, korisnik_idKorisnika) VALUES ('Probno dijete', '6_7', ?)",
                idKorisnika);
        long kategorija = unesi("INSERT INTO kategorija (Naziv) VALUES (?)", "Test " + UUID.randomUUID());
        idIgrice = unesi("INSERT INTO igrica (IdKategorije, Naziv, Status, MinimalniUzrast, MaksimalniUzrast) "
                + "VALUES (?, 'Test igrica', 'AKTIVNA', 4, 10)", kategorija);
    }

    // ------------------------------------------------------------------ slaganje slova

    @Test
    void slaganjeSlova_tacanIPogresanPotezIPonavljanje() throws Exception {
        long aktivnost = novaAktivnost("slaganje-slova", 10);
        baza.update("INSERT INTO slaganje_slova (IdAktivnosti, CiljniTekst) VALUES (?, 'PAS')", aktivnost);
        long pokusaj = zapocniAktivnost(aktivnost);
        String osnova = "/api/pokusaji-aktivnosti/" + pokusaj;

        // Igra ne smije otkriti ciljni tekst ni redoslijed slova.
        mvc.perform(dohvati(osnova + "/slaganje-slova"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.brojSlova").value(3))
                .andExpect(jsonPath("$.maksimalniBodovi").value(10))
                .andExpect(jsonPath("$.duzineRijeci[0]").value(3))
                .andExpect(jsonPath("$.ponudjenaSlova", hasSize(3)))
                .andExpect(jsonPath("$.ciljniTekst").doesNotExist())
                .andExpect(jsonPath("$.potvrdjenaSlova", hasSize(0)));

        // Pogrešno slovo: bez bodova, igra se nastavlja.
        mvc.perform(slovo(osnova, UUID.randomUUID(), 0, "S"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.tacno").value(false))
                .andExpect(jsonPath("$.dodijeljeniBodovi").value(0))
                .andExpect(jsonPath("$.zavrsena").value(false));

        // Tačno slovo; 10 bodova na 3 slova: 3 + 3 + 4.
        UUID prvi = UUID.randomUUID();
        String odgovor = telo(mvc.perform(slovo(osnova, prvi, 0, "P"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.tacno").value(true))
                .andExpect(jsonPath("$.dodijeljeniBodovi").value(3))
                .andExpect(jsonPath("$.osvojeniBodovi").value(3))
                .andExpect(jsonPath("$.potvrdjenaSlova", hasSize(1)))
                .andReturn());

        // Mrežni retry s istim UUID-om: isti odgovor, bodovi se ne dodjeljuju ponovo.
        assertEquals(odgovor, telo(mvc.perform(slovo(osnova, prvi, 0, "P")).andExpect(status().isOk()).andReturn()));
        // Isti UUID, drugi sadržaj: 409.
        mvc.perform(slovo(osnova, prvi, 1, "A")).andExpect(status().isConflict());
        // Isto polje s novim UUID-om: tačno, ali bez novih bodova.
        mvc.perform(slovo(osnova, UUID.randomUUID(), 0, "P"))
                .andExpect(jsonPath("$.tacno").value(true))
                .andExpect(jsonPath("$.dodijeljeniBodovi").value(0))
                .andExpect(jsonPath("$.osvojeniBodovi").value(3));

        // Neispravni zahtjevi.
        mvc.perform(slovo(osnova, UUID.randomUUID(), 7, "A")).andExpect(status().isBadRequest());
        mvc.perform(slovo(osnova, UUID.randomUUID(), 1, "AB")).andExpect(status().isBadRequest());

        // Ponovno otvaranje ekrana: stanje se vraća sa servera.
        mvc.perform(dohvati(osnova + "/slaganje-slova"))
                .andExpect(jsonPath("$.potvrdjenaSlova", hasSize(1)))
                .andExpect(jsonPath("$.potvrdjenaSlova[0].pozicija").value(0))
                .andExpect(jsonPath("$.potvrdjenaSlova[0].znak").value("P"));

        // Preostala dva slova završavaju aktivnost s tačno 10 bodova.
        mvc.perform(slovo(osnova, UUID.randomUUID(), 1, "A"))
                .andExpect(jsonPath("$.dodijeljeniBodovi").value(3)).andExpect(jsonPath("$.zavrsena").value(false));
        mvc.perform(slovo(osnova, UUID.randomUUID(), 2, "S"))
                .andExpect(jsonPath("$.dodijeljeniBodovi").value(4))
                .andExpect(jsonPath("$.osvojeniBodovi").value(10))
                .andExpect(jsonPath("$.zavrsena").value(true));

        // Poslije završetka novi potez nije dozvoljen.
        mvc.perform(slovo(osnova, UUID.randomUUID(), 0, "P")).andExpect(status().isConflict());
        mvc.perform(dohvati(osnova)).andExpect(jsonPath("$.status").value("ZAVRSEN"))
                .andExpect(jsonPath("$.osvojeniBodovi").value(10));
    }

    @Test
    void slaganjeSlova_dijakritikIVelikaMalaSlova() throws Exception {
        long aktivnost = novaAktivnost("slaganje-slova", 10);
        baza.update("INSERT INTO slaganje_slova (IdAktivnosti, CiljniTekst) VALUES (?, 'ž a')", aktivnost);
        String osnova = "/api/pokusaji-aktivnosti/" + zapocniAktivnost(aktivnost);

        mvc.perform(dohvati(osnova + "/slaganje-slova"))
                .andExpect(jsonPath("$.brojSlova").value(2)); // razmak nije slovo
        mvc.perform(slovo(osnova, UUID.randomUUID(), 0, "ž"))
                .andExpect(jsonPath("$.tacno").value(true))
                .andExpect(jsonPath("$.potvrdjenaSlova[0].znak").value("Ž"));
    }

    // ------------------------------------------------------------------ bajka

    @Test
    void bajka_pamtiPozicijuIStranicuITraziZavrsetak() throws Exception {
        long aktivnost = novaAktivnost("bajka", 10);
        baza.update("INSERT INTO bajka (IdAktivnosti, Naslov, Tekst) VALUES (?, 'Medo', 'Prvi odlomak.\n\nDrugi odlomak.')",
                aktivnost);
        long pokusaj = zapocniAktivnost(aktivnost);
        String osnova = "/api/pokusaji-aktivnosti/" + pokusaj;

        mvc.perform(dohvati(osnova + "/bajka"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.naslov").value("Medo"))
                .andExpect(jsonPath("$.posljednjaPozicijaSekunde").value(0))
                .andExpect(jsonPath("$.posljednjiZnak").value(0))
                .andExpect(jsonPath("$.maksimalniBodovi").value(10))
                .andExpect(jsonPath("$.zavrseno").value(false));

        // Slušanje upisuje samo sekunde, čitanje samo znak; polje koje nije poslano ostaje.
        mvc.perform(pregled(osnova, "{\"posljednjaPozicijaSekunde\":125}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.posljednjaPozicijaSekunde").value(125))
                .andExpect(jsonPath("$.posljednjiZnak").value(0));
        mvc.perform(pregled(osnova, "{\"posljednjiZnak\":42}"))
                .andExpect(jsonPath("$.posljednjaPozicijaSekunde").value(125))
                .andExpect(jsonPath("$.posljednjiZnak").value(42));
        mvc.perform(pregled(osnova, "{}")).andExpect(status().isBadRequest());
        mvc.perform(pregled(osnova, "{\"posljednjaPozicijaSekunde\":-1}")).andExpect(status().isBadRequest());

        // Ponovno otvaranje: oba mjesta se vraćaju.
        mvc.perform(dohvati(osnova + "/bajka"))
                .andExpect(jsonPath("$.posljednjaPozicijaSekunde").value(125))
                .andExpect(jsonPath("$.posljednjiZnak").value(42));

        // Završetak daje pune bodove; ponovljeni zahtjev vraća isti odgovor.
        UUID uuid = UUID.randomUUID();
        String zavrsetak = telo(mvc.perform(zavrsetakBajke(osnova, uuid))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.tacno").value(true))
                .andExpect(jsonPath("$.dodijeljeniBodovi").value(10))
                .andExpect(jsonPath("$.zavrsena").value(true)).andReturn());
        assertEquals(zavrsetak, telo(mvc.perform(zavrsetakBajke(osnova, uuid)).andExpect(status().isOk()).andReturn()));

        // Poslije završetka pozicija se više ne upisuje, ali se može pročitati.
        mvc.perform(pregled(osnova, "{\"posljednjaPozicijaSekunde\":5}")).andExpect(status().isConflict());
        mvc.perform(dohvati(osnova + "/bajka")).andExpect(jsonPath("$.zavrseno").value(true));
    }

    // ------------------------------------------------------------------ pristup

    @Test
    void tudjiPokusajINeprijavljenKorisnik() throws Exception {
        long aktivnost = novaAktivnost("bajka", 10);
        baza.update("INSERT INTO bajka (IdAktivnosti, Naslov, Tekst) VALUES (?, 'Medo', 'Tekst.')", aktivnost);
        String osnova = "/api/pokusaji-aktivnosti/" + zapocniAktivnost(aktivnost);

        // Drugi korisnik, bez profila: server vraća 404 kao da pokušaj ne postoji.
        long drugi = noviKorisnik();
        mvc.perform(get(osnova + "/bajka").with(prijavljen(drugi))).andExpect(status().isNotFound());
        mvc.perform(pregledKao(osnova, "{\"posljednjiZnak\":3}", drugi)).andExpect(status().isNotFound());

        // Bez prijave: 401.
        mvc.perform(get(osnova + "/bajka")).andExpect(status().isUnauthorized());
    }

    // ------------------------------------------------------------------ pomoćne metode

    private long noviKorisnik() {
        String id = UUID.randomUUID().toString().replace("-", "").substring(0, 16);
        return unesi("INSERT INTO korisnik (Ime, KorisnickoIme, Email, LozinkaHash, DatumKreiranja) "
                + "VALUES ('Test', ?, ?, 'x', CURRENT_TIMESTAMP(3))", "t" + id, "t" + id + "@test.local");
    }

    private long novaAktivnost(String oznakaTipa, int bodovi) {
        long nivo = unesi("INSERT INTO nivo (IdIgrice, RedniBroj, Naziv) VALUES (?, 1, 'Nivo 1')", idIgrice);
        Long tip = baza.queryForObject("SELECT IdTipa FROM tip_aktivnosti WHERE Oznaka = ?", Long.class, oznakaTipa);
        return unesi("INSERT INTO aktivnost (IdNivoa, IdTipa, RedniBroj, Tezina, BrojBodova) VALUES (?, ?, 1, 'LAKO', ?)",
                nivo, tip, bodovi);
    }

    /** Pokrece nivo i aktivnost kroz stvarne rute i vraća ID pokušaja aktivnosti. */
    private long zapocniAktivnost(long idAktivnosti) throws Exception {
        Long idNivoa = baza.queryForObject("SELECT IdNivoa FROM aktivnost WHERE IdAktivnosti = ?", Long.class, idAktivnosti);
        String igra = telo(mvc.perform(post("/api/pokusaji-igre").with(prijavljen(idKorisnika)).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"idIgraca\":" + idIgraca + ",\"idIgrice\":" + idIgrice + ",\"idNivoa\":" + idNivoa + "}"))
                .andExpect(status().isCreated()).andReturn());
        long idIgre = prviBroj(igra, "id");
        String aktivnost = telo(mvc.perform(post("/api/pokusaji-igre/" + idIgre + "/pokusaji-aktivnosti")
                        .with(prijavljen(idKorisnika)).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"idAktivnosti\":" + idAktivnosti + "}"))
                .andExpect(status().isCreated()).andReturn());
        return prviBroj(aktivnost, "id");
    }

    private MockHttpServletRequestBuilder dohvati(String putanja) {
        return get(putanja).with(prijavljen(idKorisnika));
    }

    private MockHttpServletRequestBuilder slovo(String osnova, UUID uuid, int pozicija, String znak) {
        return post(osnova + "/slova").with(prijavljen(idKorisnika)).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                .content("{\"idZahtjeva\":\"" + uuid + "\",\"pozicija\":" + pozicija + ",\"izabraniZnak\":\"" + znak + "\"}");
    }

    private MockHttpServletRequestBuilder pregled(String osnova, String json) {
        return pregledKao(osnova, json, idKorisnika);
    }

    private MockHttpServletRequestBuilder pregledKao(String osnova, String json, long korisnik) {
        return put(osnova + "/pregled-bajke").with(prijavljen(korisnik)).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content(json);
    }

    private MockHttpServletRequestBuilder zavrsetakBajke(String osnova, UUID uuid) {
        return post(osnova + "/zavrsetak-bajke").with(prijavljen(idKorisnika)).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content("{\"idZahtjeva\":\"" + uuid + "\"}");
    }

    private static org.springframework.test.web.servlet.request.RequestPostProcessor prijavljen(long idKorisnika) {
        return authentication(new UsernamePasswordAuthenticationToken(new MobilniKorisnik(idKorisnika), null,
                List.of(new SimpleGrantedAuthority("ROLE_KORISNIK"))));
    }

    private long unesi(String sql, Object... parametri) {
        baza.update(sql, parametri);
        return baza.queryForObject("SELECT LAST_INSERT_ID()", Long.class);
    }

    private static String telo(MvcResult rezultat) throws Exception {
        return rezultat.getResponse().getContentAsString();
    }

    private static long prviBroj(String json, String polje) {
        var m = Pattern.compile("\"" + polje + "\"\\s*:\\s*(\\d+)").matcher(json);
        if (!m.find()) throw new AssertionError("Nema polja " + polje + " u: " + json);
        return Long.parseLong(m.group(1));
    }
}
