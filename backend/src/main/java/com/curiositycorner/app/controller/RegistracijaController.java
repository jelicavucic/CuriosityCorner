package com.curiositycorner.app.controller;

import com.curiositycorner.app.exception.ApiException;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.nio.charset.StandardCharsets;
import java.util.Locale;

@RestController
@RequestMapping("/api/registracija")
public class RegistracijaController {
    private final NamedParameterJdbcTemplate baza;
    private final PasswordEncoder encoder;

    public RegistracijaController(NamedParameterJdbcTemplate baza, PasswordEncoder encoder) {
        this.baza = baza;
        this.encoder = encoder;
    }

    @CrossOrigin
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public RegistracijaResponse registruj(@Valid @RequestBody RegistracijaRequest zahtjev) {
        if (zahtjev.lozinka().getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Lozinka je preduga.");
        }

        String ime = zahtjev.ime().strip();
        String korisnickoIme = zahtjev.korisnickoIme().strip();
        var korisnik = new MapSqlParameterSource()
                .addValue("ime", ime)
                .addValue("korisnickoIme", korisnickoIme)
                .addValue("email", zahtjev.email().strip().toLowerCase(Locale.ROOT))
                .addValue("lozinkaHash", encoder.encode(zahtjev.lozinka()));
        var idKorisnika = new GeneratedKeyHolder();
        try {
            baza.update("""
                    INSERT INTO korisnik (Ime, KorisnickoIme, Email, LozinkaHash, DatumKreiranja)
                    VALUES (:ime, :korisnickoIme, :email, :lozinkaHash, CURRENT_TIMESTAMP(3))
                    """, korisnik, idKorisnika);
        } catch (DuplicateKeyException e) {
            throw new ApiException(HttpStatus.CONFLICT, "Korisničko ime ili e-mail već postoji.");
        }

        var igrac = new MapSqlParameterSource()
                .addValue("ime", ime)
                .addValue("grupaUzrasta", zahtjev.grupaUzrasta())
                .addValue("idKorisnika", idKorisnika.getKeyAs(Number.class));
        var idIgraca = new GeneratedKeyHolder();
        baza.update("""
                INSERT INTO igrac (Ime, GrupaUzrasta, korisnik_idKorisnika)
                VALUES (:ime, :grupaUzrasta, :idKorisnika)
                """, igrac, idIgraca);
        return new RegistracijaResponse(idIgraca.getKeyAs(Number.class).toString(), korisnickoIme);
    }

    public record RegistracijaRequest(
            @NotBlank @Size(max = 150) String ime,
            @NotBlank @Size(max = 100) String korisnickoIme,
            @NotBlank @Email @Size(max = 255) String email,
            @NotBlank @Size(min = 8, max = 72) String lozinka,
            @NotBlank @Pattern(regexp = "4_5|6_7|8_9|10_PLUS") String grupaUzrasta
    ) { }

    public record RegistracijaResponse(String idIgraca, String korisnickoIme) { }
}
