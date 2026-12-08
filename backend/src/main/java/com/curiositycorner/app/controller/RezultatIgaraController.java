package com.curiositycorner.app.controller;

import com.curiositycorner.app.dto.pokusaj.PotezResponse;
import com.curiositycorner.app.dto.pokusaj.RezultatIgreRequest;
import com.curiositycorner.app.service.RezultatIgaraService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/pokusaji-aktivnosti/{id}")
public class RezultatIgaraController {
    private final RezultatIgaraService rezultati;

    public RezultatIgaraController(RezultatIgaraService rezultati) { this.rezultati = rezultati; }

    @PostMapping("/memorija/rezultat")
    public PotezResponse memorija(@PathVariable long id, @Valid @RequestBody RezultatIgreRequest zahtjev) {
        return rezultati.memorija(id, zahtjev);
    }

    @PostMapping("/osmosmjerka/rezultat")
    public PotezResponse osmosmjerka(@PathVariable long id, @Valid @RequestBody RezultatIgreRequest zahtjev) {
        return rezultati.osmosmjerka(id, zahtjev);
    }
}
