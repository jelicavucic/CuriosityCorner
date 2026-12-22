package com.curiositycorner.app.controller;

import com.curiositycorner.app.config.MobilniKorisnik;
import com.curiositycorner.app.dto.igrica.IgricaResponse;
import com.curiositycorner.app.exception.ApiException;
import com.curiositycorner.app.service.EmailRegistracijaService;
import com.curiositycorner.app.service.MobilnaSesija;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.sql.SQLException;
import java.sql.Statement;
import java.util.List;
import java.util.OptionalLong;

import static org.springframework.http.HttpStatus.*;

@RestController
@RequestMapping("/api")
public class RegistracijaController {
    private static final Logger log = LoggerFactory.getLogger(RegistracijaController.class);
    private static final java.util.regex.Pattern NEPOZNATA_KOLONA =
            java.util.regex.Pattern.compile("Unknown column '([a-zA-Z0-9_.]+)'");
    private final JdbcTemplate baza;
    private final EmailRegistracijaService registracija;
    private final MobilnaSesija sesija;

    public RegistracijaController(JdbcTemplate baza, EmailRegistracijaService registracija, MobilnaSesija sesija) {
        this.baza = baza;
        this.registracija = registracija;
        this.sesija = sesija;
    }

    @PostMapping("/registracija/email/posalji-kod")
    @ResponseStatus(ACCEPTED)
    public KodResponse posalji(@Valid @RequestBody PosaljiRequest zahtjev) {
        return new KodResponse(registracija.posalji(zahtjev.email(), zahtjev.lozinka()));
    }

    @PostMapping("/registracija/email/potvrdi-kod")
    @ResponseStatus(NO_CONTENT)
    public void potvrdi(@Valid @RequestBody PotvrdiRequest zahtjev, HttpServletRequest request,
                        HttpServletResponse response) {
        OptionalLong potvrdjeno;
        try {
            potvrdjeno = registracija.potvrdi(zahtjev.zahtjevId(), zahtjev.kod());
        } catch (DataAccessException e) {
            Throwable uzrok = e.getMostSpecificCause();
            if (uzrok instanceof SQLException sql) {
                var nepoznata = NEPOZNATA_KOLONA.matcher(sql.getMessage() == null ? "" : sql.getMessage());
                log.error("Upis potvrde naloga u MySQL nije uspio. SQLState: {}, MySQL kod: {}, kolona: {}",
                        sql.getSQLState(), sql.getErrorCode(), nepoznata.find() ? nepoznata.group(1) : "-");
            } else {
                log.error("Upis potvrde naloga u MySQL nije uspio. Tip: {}", uzrok.getClass().getSimpleName());
            }
            throw new ApiException(SERVICE_UNAVAILABLE, "Kod nije moguće potvrditi zbog greške pri upisu naloga u bazu.");
        }
        if (potvrdjeno.isEmpty()) {
            throw new ApiException(BAD_REQUEST, "Kod je pogrešan, istekao je ili je iskorišten. Po potrebi zatraži novi.");
        }
        sesija.zapocni(potvrdjeno.getAsLong(), request, response);
    }

    @PostMapping({"/registracija", "/igraci"})
    @ResponseStatus(CREATED)
    public ProfilResponse kreiraj(@AuthenticationPrincipal MobilniKorisnik korisnik,
                                  @Valid @RequestBody ProfilRequest zahtjev) {
        var id = new GeneratedKeyHolder();
        String ime = zahtjev.ime().strip();
        String korisnickoIme = zahtjev.korisnickoIme().strip();
        baza.update(connection -> {
            var statement = connection.prepareStatement("""
                    INSERT INTO igrac (Ime, KorisnickoIme, GrupaUzrasta, korisnik_idKorisnika)
                    VALUES (?, ?, ?, ?)
                    """, Statement.RETURN_GENERATED_KEYS);
            statement.setString(1, ime);
            statement.setString(2, korisnickoIme);
            statement.setString(3, zahtjev.grupaUzrasta());
            statement.setLong(4, korisnik.idKorisnika());
            return statement;
        }, id);
        return new ProfilResponse(id.getKey().toString(), ime, korisnickoIme, zahtjev.grupaUzrasta(), null);
    }

    @GetMapping("/igraci")
    public List<ProfilResponse> profili(@AuthenticationPrincipal MobilniKorisnik korisnik,
                                       HttpServletRequest request, HttpServletResponse response) {
        sesija.obnovi(request, response);
        return baza.query("""
                SELECT i.IdIgraca, i.Ime, i.KorisnickoIme, i.GrupaUzrasta, a.idAvatara, a.Naziv, a.PutanjaSlike
                FROM igrac i LEFT JOIN avatar a ON a.idAvatara = i.idAvatara
                WHERE i.korisnik_idKorisnika = ? ORDER BY i.IdIgraca
                """, (rs, row) -> new ProfilResponse(rs.getString(1), rs.getString(2), rs.getString(3),
                rs.getString(4), rs.getObject(5) == null ? null :
                new ProfilAvatar(rs.getInt(5), rs.getString(6), rs.getString(7))), korisnik.idKorisnika());
    }

    @GetMapping("/igraci/{id}/igrice")
    public List<IgricaResponse> igriceZaProfil(@AuthenticationPrincipal MobilniKorisnik korisnik,
                                                @PathVariable long id) {
        return baza.query("""
                SELECT g.IdIgrice, g.IdKategorije, g.Naziv, g.Opis, g.Status,
                       g.MinimalniUzrast, g.MaksimalniUzrast
                FROM igrac p
                JOIN igrica g ON g.Status = 'AKTIVNA'
                WHERE p.IdIgraca = ?
                  AND p.korisnik_idKorisnika = ?
                  AND g.MinimalniUzrast <= CASE p.GrupaUzrasta
                      WHEN '4_5' THEN 5 WHEN '6_7' THEN 7
                      WHEN '8_9' THEN 9 ELSE 99 END
                  AND g.MaksimalniUzrast >= CASE p.GrupaUzrasta
                      WHEN '4_5' THEN 4 WHEN '6_7' THEN 6
                      WHEN '8_9' THEN 8 ELSE 10 END
                ORDER BY g.IdIgrice
                """, (rs, row) -> new IgricaResponse(
                rs.getLong(1), rs.getLong(2), rs.getString(3), rs.getString(4),
                rs.getString(5), rs.getInt(6), rs.getInt(7)), id, korisnik.idKorisnika());
    }

    @PutMapping("/igraci/{id}/avatar")
    @ResponseStatus(NO_CONTENT)
    public void avatar(@AuthenticationPrincipal MobilniKorisnik korisnik, @PathVariable long id,
                       @Valid @RequestBody AvatarRequest zahtjev) {
        if (baza.update("""
                UPDATE igrac i JOIN avatar a ON a.idAvatara = ? AND a.Aktivan = TRUE
                SET i.idAvatara = a.idAvatara WHERE i.IdIgraca = ? AND i.korisnik_idKorisnika = ?
                """, zahtjev.idAvatara(), id, korisnik.idKorisnika()) == 0) {
            throw new ApiException(NOT_FOUND, "Profil ili avatar nije pronađen.");
        }
    }

    public record PosaljiRequest(@NotBlank @Email @Size(max = 255) String email,
                                 @NotBlank @Size(min = 8, max = 72) String lozinka) { }
    public record PotvrdiRequest(@NotBlank @Pattern(regexp = "[0-9a-fA-F-]{36}") String zahtjevId,
                                 @NotBlank @Pattern(regexp = "[0-9]{6}") String kod) { }
    public record KodResponse(String zahtjevId) { }
    public record ProfilRequest(@NotBlank @Size(max = 150) String ime,
                                @NotBlank @Size(max = 20) String korisnickoIme,
                                @NotBlank @Pattern(regexp = "4_5|6_7|8_9|10_PLUS") String grupaUzrasta) { }
    public record ProfilResponse(String idIgraca, String ime, String korisnickoIme, String grupaUzrasta,
                                 ProfilAvatar avatar) { }
    public record ProfilAvatar(int id, String naziv, String putanjaSlike) { }
    public record AvatarRequest(@NotNull @Positive Integer idAvatara) { }
}
