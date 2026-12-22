package com.curiositycorner.app.controller;

import com.curiositycorner.app.config.MobilniKorisnik;
import com.curiositycorner.app.exception.ApiException;
import com.curiositycorner.app.service.RoditeljskiKutakPristup;
import com.curiositycorner.app.service.MobilnaSesija;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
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
    private final MobilnaSesija sesija;
    private final JdbcTemplate baza;
    private final PasswordEncoder encoder;
    private final RoditeljskiKutakPristup pristup;

    public RoditeljskiKutakController(JdbcTemplate baza, PasswordEncoder encoder, RoditeljskiKutakPristup pristup, MobilnaSesija sesija) {
        this.sesija = sesija;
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

    public record PromjenaLozinke(@NotBlank @Size(max = 72) String trenutna,
                                 @NotBlank @Size(min = 8, max = 72) String nova) { }

    @PostMapping("/lozinka")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void promijeniLozinku(@Valid @RequestBody PromjenaLozinke unos,
                                 @AuthenticationPrincipal MobilniKorisnik korisnik,
                                 HttpServletRequest request, HttpServletResponse response) {
        pristup.provjeri(request);
        if (korisnik == null) throw neuspjelaProvjera();
        if (unos.trenutna().getBytes(StandardCharsets.UTF_8).length > 72 ||
                unos.nova().getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Lozinka je preduga. Koristi najviše 72 bajta.");
        }
        var hashovi = baza.query("""
                SELECT LozinkaHash FROM korisnik WHERE idKorisnika = ? AND EmailPotvrdjen IS NOT NULL
                """, (rs, red) -> rs.getString(1), korisnik.idKorisnika());
        if (hashovi.isEmpty() || !encoder.matches(unos.trenutna(), hashovi.getFirst())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Trenutna lozinka nije tačna.");
        }
        if (unos.trenutna().equals(unos.nova())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Nova lozinka mora se razlikovati od trenutne.");
        }
        int broj = baza.update("""
                UPDATE korisnik SET LozinkaHash = ?
                WHERE idKorisnika = ? AND BINARY LozinkaHash = ? AND EmailPotvrdjen IS NOT NULL
                """, encoder.encode(unos.nova()), korisnik.idKorisnika(), hashovi.getFirst());
        if (broj != 1) throw new ApiException(HttpStatus.CONFLICT, "Nalog je izmijenjen. Pokušaj ponovo.");
        sesija.zavrsi(request, response);
    }

    private ApiException neuspjelaProvjera() {
        return new ApiException(UNAUTHORIZED, "Lozinka nije tačna. Pokušaj ponovo.");
    }

    public record LozinkaRequest(@NotBlank @Size(max = 72) String lozinka) { }
}