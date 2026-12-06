package com.curiositycorner.app.service;

import com.curiositycorner.app.config.MobilniKorisnik;
import com.curiositycorner.app.exception.ApiException;
import com.curiositycorner.app.repository.PokusajIgreRepository;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;

import static org.springframework.http.HttpStatus.*;

@Service
public class PristupIgraca {
    private final PokusajIgreRepository igre;

    public PristupIgraca(PokusajIgreRepository igre) {
        this.igre = igre;
    }

    public void provjeri(long idIgraca) {
        var prijava = SecurityContextHolder.getContext().getAuthentication();
        if (prijava == null || !prijava.isAuthenticated()
                || !(prijava.getPrincipal() instanceof MobilniKorisnik korisnik)) {
            throw new ApiException(UNAUTHORIZED, "Potrebna je mobilna prijava.");
        }
        if (prijava.getAuthorities().stream().noneMatch(r -> r.getAuthority().equals("ROLE_KORISNIK"))) {
            throw new ApiException(FORBIDDEN, "Potrebna je uloga korisnika.");
        }
        if (igre.brojDostupnihProfila(idIgraca, korisnik.idKorisnika()) == 0) {
            throw new ApiException(NOT_FOUND, "Profil ili pokušaj nije pronađen.");
        }
    }
}
