package com.curiositycorner.app.controller;

import com.curiositycorner.app.dto.pokusaj.RezultatAktivnostiResponse;
import com.curiositycorner.app.service.RezultatiAktivnostiService;
import org.springframework.web.bind.annotation.*;
import java.util.List;
import jakarta.servlet.http.HttpServletRequest;
import com.curiositycorner.app.service.RoditeljskiKutakPristup;

@RestController
@RequestMapping("/api/igraci/{id}/rezultati-aktivnosti")
public class RezultatiAktivnostiController {
    private final RezultatiAktivnostiService rezultati;
    private final RoditeljskiKutakPristup roditeljskiPristup;

    public RezultatiAktivnostiController(RezultatiAktivnostiService rezultati, RoditeljskiKutakPristup roditeljskiPristup) {
        this.rezultati = rezultati;
        this.roditeljskiPristup = roditeljskiPristup;
    }

    @GetMapping
    public List<RezultatAktivnostiResponse> rezultati(@PathVariable long id, HttpServletRequest request) {
        roditeljskiPristup.provjeri(request);
        return rezultati.dohvati(id);
    }
}
