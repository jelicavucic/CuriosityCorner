package com.curiositycorner.app.controller;

import com.curiositycorner.app.dto.pokusaj.*;
import com.curiositycorner.app.service.*;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;
import org.springframework.http.HttpStatus;
import com.curiositycorner.app.repository.OdabraneAktivnostiRepository;
import java.util.List;

@RestController
@RequestMapping("/api/pokusaji-igre")
public class PokusajIgreController {
    private final PokusajIgreService igre;
    private final PokusajAktivnostiService aktivnosti;

    public PokusajIgreController(PokusajIgreService igre, PokusajAktivnostiService aktivnosti) {
        this.igre = igre;
        this.aktivnosti = aktivnosti;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public PokusajIgreResponse zapocni(@Valid @RequestBody PocetakIgreRequest zahtjev) {
        return igre.zapocni(zahtjev);
    }

    @GetMapping("/{id}")
    public PokusajIgreResponse dohvati(@PathVariable long id) {
        return igre.dohvati(id);
    }

    @GetMapping("/{id}/odabrane-aktivnosti")
    public List<OdabraneAktivnostiRepository.Odabrana> odabrane(@PathVariable long id) {
        return igre.odabraneAktivnosti(id);
    }

    @PostMapping("/{id}/pokusaji-aktivnosti")
    @ResponseStatus(HttpStatus.CREATED)
    public PokusajAktivnostiResponse zapocniAktivnost(@PathVariable long id,
                                                     @Valid @RequestBody PocetakAktivnostiRequest zahtjev) {
        return aktivnosti.zapocni(id, zahtjev.idAktivnosti());
    }

    @PostMapping("/{id}/zavrsetak")
    public PokusajIgreResponse zavrsi(@PathVariable long id) {
        return igre.zavrsi(id);
    }

    @PostMapping("/{id}/prekid")
    public PokusajIgreResponse prekini(@PathVariable long id) {
        return igre.prekini(id);
    }
}
