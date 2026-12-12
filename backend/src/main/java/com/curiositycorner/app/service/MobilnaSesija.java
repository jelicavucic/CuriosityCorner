package com.curiositycorner.app.service;

import com.curiositycorner.app.config.MobilniKorisnik;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.security.web.csrf.HttpSessionCsrfTokenRepository;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.util.List;

@Service
public class MobilnaSesija {
    private static final Duration ROK_NEAKTIVNOSTI = Duration.ofDays(365);
    private final SecurityContextRepository contexts;

    public MobilnaSesija(SecurityContextRepository contexts) {
        this.contexts = contexts;
    }

    public void zapocni(long idKorisnika, HttpServletRequest request, HttpServletResponse response) {
        var session = request.getSession();
        String sessionId = request.changeSessionId();
        session.setMaxInactiveInterval((int) ROK_NEAKTIVNOSTI.toSeconds());
        new HttpSessionCsrfTokenRepository().saveToken(null, request, response);

        var context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(UsernamePasswordAuthenticationToken.authenticated(
                new MobilniKorisnik(idKorisnika), null, List.of(new SimpleGrantedAuthority("ROLE_KORISNIK"))));
        SecurityContextHolder.setContext(context);
        contexts.saveContext(context, request, response);
        postaviKolacic(request, response, sessionId, ROK_NEAKTIVNOSTI);
    }

    public void obnovi(HttpServletRequest request, HttpServletResponse response) {
        var session = request.getSession(false);
        if (session == null) return;

        session.setMaxInactiveInterval((int) ROK_NEAKTIVNOSTI.toSeconds());
        postaviKolacic(request, response, session.getId(), ROK_NEAKTIVNOSTI);
    }

    public void zavrsi(HttpServletRequest request, HttpServletResponse response) {
        var session = request.getSession(false);
        if (session != null) session.invalidate();
        SecurityContextHolder.clearContext();
        postaviKolacic(request, response, "", Duration.ZERO);
    }

    private void postaviKolacic(HttpServletRequest request, HttpServletResponse response, String id, Duration trajanje) {
        var postavke = request.getServletContext().getSessionCookieConfig();
        String naziv = postavke.getName() == null ? "JSESSIONID" : postavke.getName();
        String path = postavke.getPath() != null ? postavke.getPath() : request.getContextPath();
        var cookie = ResponseCookie.from(naziv, id)
                .path(path.isEmpty() ? "/" : path).httpOnly(true)
                .secure(request.isSecure() || postavke.isSecure()).sameSite("Lax")
                .maxAge(trajanje).build();
        response.setHeader(HttpHeaders.SET_COOKIE, cookie.toString());
    }
}
