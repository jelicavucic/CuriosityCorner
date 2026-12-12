package com.curiositycorner.app.service;

import com.curiositycorner.app.exception.ApiException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mail.MailAuthenticationException;
import org.springframework.mail.MailException;
import org.springframework.mail.MailSendException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.OptionalLong;
import java.util.UUID;
import java.util.regex.Pattern;

import static org.springframework.http.HttpStatus.*;

@Service
public class EmailRegistracijaService {
    private static final Logger log = LoggerFactory.getLogger(EmailRegistracijaService.class);
    private static final Pattern SMTP_STATUS = Pattern.compile("\\b[45]\\d{2} [45]\\.\\d{1,3}\\.\\d{1,3}\\b");
    private final JdbcTemplate baza;
    private final PasswordEncoder encoder;
    private final ObjectProvider<JavaMailSender> mail;
    private final String posiljalac;
    private final SecureRandom random = new SecureRandom();

    public EmailRegistracijaService(JdbcTemplate baza, PasswordEncoder encoder,
                                    ObjectProvider<JavaMailSender> mail, @Value("${app.mail.from}") String posiljalac) {
        this.baza = baza;
        this.encoder = encoder;
        this.mail = mail;
        this.posiljalac = posiljalac;
    }

    @Transactional
    public String posalji(String email, String lozinka) {
        if (lozinka.getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new ApiException(BAD_REQUEST, "Lozinka je preduga.");
        }
        var sender = mail.getIfAvailable();
        if (sender == null || posiljalac.isBlank()) {
            throw new ApiException(SERVICE_UNAVAILABLE, "Slanje e-maila nije podešeno.");
        }
        String adresa = email.strip().toLowerCase(Locale.ROOT);
        var stariNalozi = baza.query("""
                SELECT LozinkaHash, EmailPotvrdjen IS NOT NULL AS Potvrdjen
                FROM korisnik WHERE Email = ?
                """, (rs, i) -> new StariNalog(rs.getString(1), rs.getBoolean(2)), adresa);
        if (!stariNalozi.isEmpty()) {
            var nalog = stariNalozi.getFirst();
            if (nalog.potvrdjen() || !encoder.matches(lozinka, nalog.lozinkaHash())) {
                throw new ApiException(CONFLICT, "Ova adresa se ne može registrovati s unesenim podacima.");
            }
        }

        String id = UUID.randomUUID().toString();
        baza.update("""
                INSERT INTO registracija_email (Email, ZahtjevId, LozinkaHash, KodHash, Poslan)
                VALUES (?, ?, '', '', CURRENT_TIMESTAMP(3))
                ON DUPLICATE KEY UPDATE Email = Email
                """, adresa, id);
        Boolean cekanje = baza.queryForObject("""
                SELECT ZahtjevId <> ? AND Poslan > CURRENT_TIMESTAMP(3) - INTERVAL 60 SECOND
                FROM registracija_email WHERE Email = ? FOR UPDATE
                """, Boolean.class, id, adresa);
        if (Boolean.TRUE.equals(cekanje)) {
            throw new ApiException(TOO_MANY_REQUESTS, "Sačekaj jednu minutu prije ponovnog slanja koda.");
        }

        String kod = String.format(Locale.ROOT, "%06d", random.nextInt(1_000_000));
        baza.update("""
                UPDATE registracija_email SET ZahtjevId = ?, LozinkaHash = ?, KodHash = ?,
                Poslan = CURRENT_TIMESTAMP(3), Pokusaji = 0 WHERE Email = ?
                """, id, encoder.encode(lozinka), encoder.encode(kod), adresa);
        var poruka = new SimpleMailMessage();
        poruka.setFrom(posiljalac);
        poruka.setTo(adresa);
        poruka.setSubject("CuriosityCorner – potvrda e-maila");
        poruka.setText("Tvoj pristupni kod je " + kod + ". Važi 10 minuta.");
        try {
            sender.send(poruka);
        } catch (MailException e) {
            Throwable uzrok = e;
            if (e instanceof MailSendException slanje && slanje.getMessageExceptions().length > 0) {
                uzrok = slanje.getMessageExceptions()[0];
            }
            String smtpStatus = "nepoznat";
            while (true) {
                var status = SMTP_STATUS.matcher(uzrok.getMessage() == null ? "" : uzrok.getMessage());
                if (status.find()) smtpStatus = status.group();
                if (uzrok.getCause() == null) break;
                uzrok = uzrok.getCause();
            }
            log.warn("SMTP slanje registracijskog koda nije uspjelo. Tip: {}, uzrok: {}, SMTP status: {}",
                    e.getClass().getSimpleName(), uzrok.getClass().getSimpleName(), smtpStatus);
            if (e instanceof MailAuthenticationException) {
                throw new ApiException(SERVICE_UNAVAILABLE, "Mejl servis je odbio prijavu naloga pošiljaoca.");
            }
            throw new ApiException(SERVICE_UNAVAILABLE, "Kod trenutno nije moguće poslati. Pokušaj ponovo.");
        }
        return id;
    }

    @Transactional
    public OptionalLong potvrdi(String id, String kod) {
        var zahtjevi = baza.query("""
                SELECT Email, LozinkaHash, KodHash FROM registracija_email
                WHERE ZahtjevId = ? AND Pokusaji < 5
                AND Poslan > CURRENT_TIMESTAMP(3) - INTERVAL 10 MINUTE FOR UPDATE
                """, (rs, i) -> new Zahtjev(rs.getString(1), rs.getString(2), rs.getString(3)), id);
        if (zahtjevi.isEmpty()) return OptionalLong.empty();

        var zahtjev = zahtjevi.getFirst();
        if (!encoder.matches(kod, zahtjev.kodHash())) {
            baza.update("UPDATE registracija_email SET Pokusaji = Pokusaji + 1 WHERE ZahtjevId = ?", id);
            return OptionalLong.empty();
        }

        int potvrdjen = baza.update("""
                UPDATE korisnik SET EmailPotvrdjen = CURRENT_TIMESTAMP(3)
                WHERE Email = ? AND EmailPotvrdjen IS NULL
                """, zahtjev.email());
        if (potvrdjen == 0) {
            upisiNoviNalog(zahtjev, id);
        }
        long idKorisnika = baza.queryForObject("SELECT idKorisnika FROM korisnik WHERE Email = ?",
                Long.class, zahtjev.email());
        baza.update("DELETE FROM registracija_email WHERE ZahtjevId = ?", id);
        return OptionalLong.of(idKorisnika);
    }

    private void upisiNoviNalog(Zahtjev zahtjev, String id) {
        var postojeceKolone = baza.queryForList("""
                SELECT LOWER(COLUMN_NAME) FROM information_schema.COLUMNS
                WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'korisnik'
                AND LOWER(COLUMN_NAME) IN ('ime', 'korisnickoime', 'datumkreiranja')
                """, String.class);

        var kolone = new ArrayList<>(List.of("Email", "LozinkaHash", "EmailPotvrdjen"));
        var vrijednosti = new ArrayList<>(List.of("?", "?", "CURRENT_TIMESTAMP(3)"));
        var parametri = new ArrayList<>(List.of(zahtjev.email(), zahtjev.lozinkaHash()));
        if (postojeceKolone.contains("ime")) {
            kolone.add("Ime");
            vrijednosti.add("?");
            parametri.add("");
        }
        if (postojeceKolone.contains("korisnickoime")) {
            kolone.add("KorisnickoIme");
            vrijednosti.add("?");
            parametri.add(id.replace("-", "").substring(0, 20));
        }
        if (postojeceKolone.contains("datumkreiranja")) {
            kolone.add("DatumKreiranja");
            vrijednosti.add("CURRENT_TIMESTAMP(3)");
        }
        baza.update("INSERT INTO korisnik (" + String.join(", ", kolone) + ") VALUES ("
                + String.join(", ", vrijednosti) + ")", parametri.toArray());
    }

    private record StariNalog(String lozinkaHash, boolean potvrdjen) { }
    private record Zahtjev(String email, String lozinkaHash, String kodHash) { }
}
