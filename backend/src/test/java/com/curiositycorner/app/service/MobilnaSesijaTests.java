package com.curiositycorner.app.service;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;

import java.time.Duration;

import static org.junit.jupiter.api.Assertions.*;

class MobilnaSesijaTests {
    private final MobilnaSesija sesija = new MobilnaSesija(new HttpSessionSecurityContextRepository());

    @Test
    void otvaranjeAplikacijeObnavljaSacuvanuSesiju() {
        var zahtjev = new MockHttpServletRequest();
        var postojeca = zahtjev.getSession();
        postojeca.setMaxInactiveInterval((int) Duration.ofDays(30).toSeconds());
        var odgovor = new MockHttpServletResponse();

        sesija.obnovi(zahtjev, odgovor);

        assertSame(postojeca, zahtjev.getSession(false));
        long ocekivaniRok = Duration.ofDays(365).toSeconds();
        assertEquals(ocekivaniRok, postojeca.getMaxInactiveInterval());
        String kolacic = odgovor.getHeader(HttpHeaders.SET_COOKIE);
        assertNotNull(kolacic);
        assertTrue(kolacic.startsWith("JSESSIONID=" + postojeca.getId() + ";"));
        assertTrue(kolacic.contains("Max-Age=" + ocekivaniRok));
        assertTrue(kolacic.contains("HttpOnly"));
    }

    @Test
    void bezPostojeceSesijeNeIzdajeKolacic() {
        var zahtjev = new MockHttpServletRequest();
        var odgovor = new MockHttpServletResponse();

        sesija.obnovi(zahtjev, odgovor);

        assertNull(zahtjev.getSession(false));
        assertNull(odgovor.getHeader(HttpHeaders.SET_COOKIE));
    }
}
