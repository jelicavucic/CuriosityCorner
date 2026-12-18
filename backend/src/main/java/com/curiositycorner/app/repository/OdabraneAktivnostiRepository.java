package com.curiositycorner.app.repository;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import java.util.List;
import java.util.Optional;

@Repository
public class OdabraneAktivnostiRepository {
    public record Odabrana(long idAktivnosti, int redniBroj, int maksimalniBodovi) { }
    private final JdbcTemplate baza;
    public OdabraneAktivnostiRepository(JdbcTemplate baza) { this.baza = baza; }

    public void sacuvaj(long pokusaj, long aktivnost, int redniBroj, int bodovi) {
        baza.update("INSERT INTO odabrana_aktivnost_pokusaja (IdPokusajaIgre, IdAktivnosti, RedniBroj, MaksimalniBodovi) VALUES (?, ?, ?, ?)",
                pokusaj, aktivnost, redniBroj, bodovi);
    }

    public List<Odabrana> dohvati(long pokusaj) {
        return baza.query("SELECT IdAktivnosti, RedniBroj, MaksimalniBodovi FROM odabrana_aktivnost_pokusaja WHERE IdPokusajaIgre = ? ORDER BY RedniBroj",
                (rs, i) -> new Odabrana(rs.getLong(1), rs.getInt(2), rs.getInt(3)), pokusaj);
    }

    public Optional<Long> prethodni(long igrac, long nivo) {
        return baza.query("SELECT p.IdPokusajaIgre FROM pokusaj_igre p WHERE p.IdIgraca = ? AND p.IdNivoa = ? AND EXISTS (SELECT 1 FROM odabrana_aktivnost_pokusaja o WHERE o.IdPokusajaIgre = p.IdPokusajaIgre) ORDER BY p.IdPokusajaIgre DESC LIMIT 1",
                (rs, i) -> rs.getLong(1), igrac, nivo).stream().findFirst();
    }
}
