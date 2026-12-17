package com.curiositycorner.app.service;

import com.curiositycorner.app.exception.ApiException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import org.springframework.stereotype.Service;

import java.time.Duration;

import static org.springframework.http.HttpStatus.UNAUTHORIZED;

@Service
public class RoditeljskiKutakPristup {
    private static final String ATRIBUT_SESIJE = "curiositycorner.roditeljskiKutakDo";
    private static final long TRAJANJE_MS = Duration.ofMinutes(10).toMillis();

    public void otkljucaj(HttpServletRequest request) {
        HttpSession sesija = request.getSession(false);
        if (sesija == null) {
            throw new ApiException(UNAUTHORIZED, "Prijavi se prije otvaranja roditeljskog kutka.");
        }
        sesija.setAttribute(ATRIBUT_SESIJE, System.currentTimeMillis() + TRAJANJE_MS);
    }

    public void provjeri(HttpServletRequest request) {
        HttpSession sesija = request.getSession(false);
        Object dozvola = sesija == null ? null : sesija.getAttribute(ATRIBUT_SESIJE);
        if (!(dozvola instanceof Long istice) || istice <= System.currentTimeMillis()) {
            if (sesija != null) sesija.removeAttribute(ATRIBUT_SESIJE);
            throw new ApiException(UNAUTHORIZED, "Ponovo unesi lozinku roditeljskog naloga za pregled napretka.");
        }
    }
}