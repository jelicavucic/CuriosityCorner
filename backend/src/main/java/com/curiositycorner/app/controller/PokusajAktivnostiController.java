package com.curiositycorner.app.controller;

import com.curiositycorner.app.dto.pokusaj.*;
import com.curiositycorner.app.service.*;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/pokusaji-aktivnosti/{id}")
public class PokusajAktivnostiController {
    private final PokusajAktivnostiService aktivnosti;
    private final IgraPitanjaService pitanja;

    public PokusajAktivnostiController(PokusajAktivnostiService aktivnosti, IgraPitanjaService pitanja) {
        this.aktivnosti = aktivnosti;
        this.pitanja = pitanja;
    }

    @GetMapping
    public PokusajAktivnostiResponse dohvati(@PathVariable long id) {
        return aktivnosti.dohvati(id);
    }

    @PostMapping("/preskoci")
    public PokusajAktivnostiResponse preskoci(@PathVariable long id) {
        return aktivnosti.preskoci(id);
    }

    @GetMapping("/pitanje")
    public PitanjeZaIgranjeResponse pitanje(@PathVariable long id) {
        return pitanja.dohvati(id);
    }

    @PostMapping("/odgovori")
    public PotezResponse odgovori(@PathVariable long id, @Valid @RequestBody OdgovorRequest zahtjev) {
        return pitanja.odgovori(id, zahtjev);
    }
}
