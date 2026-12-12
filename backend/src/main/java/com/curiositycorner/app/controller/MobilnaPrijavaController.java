package com.curiositycorner.app.controller;

import com.curiositycorner.app.exception.ApiException;
import com.curiositycorner.app.service.MobilnaSesija;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.*;

import java.nio.charset.StandardCharsets;
import java.util.Locale;

@RestController
@RequestMapping("/api/auth")
public class MobilnaPrijavaController {
    private final JdbcTemplate baza;
    private final PasswordEncoder encoder;
    private final MobilnaSesija sesija;
    private final String zamjenskiHash;

    public MobilnaPrijavaController(JdbcTemplate baza, PasswordEncoder encoder, MobilnaSesija sesija) {
        this.baza = baza;
        this.encoder = encoder;
        this.sesija = sesija;
        this.zamjenskiHash = encoder.encode(java.util.UUID.randomUUID().toString());
    }

    @GetMapping("/csrf")
    public CsrfToken csrf(CsrfToken token) {
        return token;
    }

    @GetMapping("/session")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void provjeriSesiju(HttpServletRequest request, HttpServletResponse response) {
        sesija.obnovi(request, response);
    }

    @PostMapping("/login")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void login(@Valid @RequestBody LoginRequest unos, HttpServletRequest request,
                      HttpServletResponse response) {
        if (unos.lozinka().getBytes(StandardCharsets.UTF_8).length > 72) throw neuspjelaPrijava();
        var korisnici = baza.query("""
                SELECT idKorisnika, LozinkaHash FROM korisnik WHERE Email = ? AND EmailPotvrdjen IS NOT NULL
                """, (rs, i) -> new Nalog(rs.getLong(1), rs.getString(2)),
                unos.email().strip().toLowerCase(Locale.ROOT));
        String hash = korisnici.isEmpty() ? zamjenskiHash : korisnici.getFirst().hash();
        if (!encoder.matches(unos.lozinka(), hash) || korisnici.isEmpty()) throw neuspjelaPrijava();

        sesija.zapocni(korisnici.getFirst().id(), request, response);
    }

    @PostMapping("/logout")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void logout(HttpServletRequest request, HttpServletResponse response) {
        sesija.zavrsi(request, response);
    }

    private ApiException neuspjelaPrijava() {
        return new ApiException(HttpStatus.UNAUTHORIZED, "Provjeri e-mail i lozinku te potvrdi adresu prije prijave.");
    }

    public record LoginRequest(@NotBlank @Email @Size(max = 255) String email,
                               @NotBlank @Size(max = 72) String lozinka) { }
    private record Nalog(long id, String hash) { }
}
