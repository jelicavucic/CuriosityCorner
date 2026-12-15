package com.curiositycorner.app.controller;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/admin/korisnici")
public class AdminKorisnikController {
    private final JdbcTemplate jdbc;

    public AdminKorisnikController(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public record Nalog(long id, String email, long brojProfila, String korisnickoIme) {}
    public record Dijete(long id, String ime, String uzrast) {}

    // Starije lokalne baze koriste idKorisnika, a schema.sql koristi korisnik_idKorisnika.
    private String kolonaNaloga() {
        var kolone = jdbc.queryForList("""
                SELECT LOWER(COLUMN_NAME) FROM information_schema.COLUMNS
                WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'igrac'
                """, String.class);
        if (kolone.contains("korisnik_idkorisnika")) return "korisnik_idKorisnika";
        if (kolone.contains("idkorisnika")) return "idKorisnika";
        throw new IllegalStateException("Nedostaje veza profila sa nalogom u tabeli igrac.");
    }

    @GetMapping
    public List<Nalog> nalozi() {
        boolean imaIme = Boolean.TRUE.equals(jdbc.queryForObject("""
                SELECT EXISTS(SELECT 1 FROM information_schema.COLUMNS
                    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'korisnik'
                    AND COLUMN_NAME = 'KorisnickoIme')
                """, Boolean.class));
        return jdbc.query("""
                SELECT k.idKorisnika, k.Email, COUNT(i.IdIgraca), %s
                FROM korisnik k LEFT JOIN igrac i ON i.%s = k.idKorisnika
                GROUP BY k.idKorisnika, k.Email ORDER BY k.Email
                """.formatted(imaIme ? "MAX(k.KorisnickoIme)" : "NULL", kolonaNaloga()),
                (rs, red) -> new Nalog(rs.getLong(1), rs.getString(2), rs.getLong(3), rs.getString(4)));
    }

    @GetMapping("/{id}/djeca")
    public List<Dijete> djeca(@PathVariable("id") long id) {
        return jdbc.query("""
                SELECT IdIgraca, Ime, GrupaUzrasta FROM igrac
                WHERE %s = ? ORDER BY Ime, IdIgraca
                """.formatted(kolonaNaloga()), (rs, red) -> new Dijete(rs.getLong(1), rs.getString(2), rs.getString(3)), id);
    }
}
