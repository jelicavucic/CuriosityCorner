package com.curiositycorner.app.controller;

import com.curiositycorner.app.config.MobilniKorisnik;
import com.curiositycorner.app.exception.ApiException;
import com.curiositycorner.app.service.RoditeljskiKutakPristup;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.nio.charset.StandardCharsets;
import java.util.List;

import static org.springframework.http.HttpStatus.UNAUTHORIZED;

@RestController
@RequestMapping("/api/auth/roditeljski-kutak")
public class RoditeljskiKutakController {
    private final JdbcTemplate baza;
    private final PasswordEncoder encoder;
    private final RoditeljskiKutakPristup pristup;

    public RoditeljskiKutakController(JdbcTemplate baza, PasswordEncoder encoder, RoditeljskiKutakPristup pristup) {
        this.baza = baza;
        this.encoder = encoder;
        this.pristup = pristup;
    }

    @GetMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void provjeriOtkljucanPristup(HttpServletRequest request) {
        pristup.provjeri(request);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void provjeriLozinku(@Valid @RequestBody LozinkaRequest unos, HttpServletRequest request) {
        var prijava = SecurityContextHolder.getContext().getAuthentication();
        if (prijava == null || !prijava.isAuthenticated()
                || !(prijava.getPrincipal() instanceof MobilniKorisnik korisnik)) {
            throw new ApiException(UNAUTHORIZED, "Prijavi se prije otvaranja roditeljskog kutka.");
        }
        if (unos.lozinka().getBytes(StandardCharsets.UTF_8).length > 72) throw neuspjelaProvjera();

        List<String> hashovi = baza.query("""
                SELECT LozinkaHash FROM korisnik
                WHERE idKorisnika = ? AND EmailPotvrdjen IS NOT NULL
                """, (rs, red) -> rs.getString(1), korisnik.idKorisnika());
        if (hashovi.isEmpty() || !encoder.matches(unos.lozinka(), hashovi.getFirst())) {
            throw neuspjelaProvjera();
        }
        pristup.otkljucaj(request);
    }

    private ApiException neuspjelaProvjera() {
        return new ApiException(UNAUTHORIZED, "Lozinka nije tačna. Pokušaj ponovo.");
    }

    public record LozinkaRequest(@NotBlank @Size(max = 72) String lozinka) { }
}