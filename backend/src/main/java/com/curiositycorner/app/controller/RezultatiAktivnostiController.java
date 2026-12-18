package com.curiositycorner.app.controller;

import com.curiositycorner.app.dto.pokusaj.RezultatAktivnostiResponse;
import com.curiositycorner.app.service.RezultatiAktivnostiService;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api/igraci/{id}/rezultati-aktivnosti")
public class RezultatiAktivnostiController {
    private final RezultatiAktivnostiService rezultati;
    public RezultatiAktivnostiController(RezultatiAktivnostiService rezultati) { this.rezultati = rezultati; }
    @GetMapping
    public List<RezultatAktivnostiResponse> rezultati(@PathVariable long id) { return rezultati.dohvati(id); }
}
