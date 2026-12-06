package com.curiositycorner.app.controller;

import com.curiositycorner.app.dto.pitanje.PitanjeResponse;
import com.curiositycorner.app.exception.ApiException;
import com.curiositycorner.app.service.PitanjeService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Collections;

@RestController
@RequestMapping("/api/aktivnosti/{id}/pitanje")
public class IgraPitanjaController {
    private final PitanjeService pitanja;

    public IgraPitanjaController(PitanjeService pitanja) {
        this.pitanja = pitanja;
    }

    @GetMapping
    public ResponseEntity<IgraPitanja> pitanje(@PathVariable Long id) {
        PitanjeResponse konfiguracija = pitanja.pronadji(id);
        var odgovori = konfiguracija.odgovori().stream()
                .map(odgovor -> new Odgovor(odgovor.id(), odgovor.idSadrzaja(), odgovor.redniBroj()))
                .collect(java.util.stream.Collectors.toCollection(java.util.ArrayList::new));
        Collections.shuffle(odgovori);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(
                new IgraPitanja(konfiguracija.idAktivnosti(), konfiguracija.idSadrzaja(), odgovori));
    }

    @PostMapping("/provjera")
    public Rezultat provjeri(@PathVariable Long id, @Valid @RequestBody Potez potez) {
        PitanjeResponse konfiguracija = pitanja.pronadji(id);
        var odgovor = konfiguracija.odgovori().stream()
                .filter(stavka -> stavka.id().equals(potez.idIzabranogOdgovora()))
                .findFirst()
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Izabrani odgovor ne pripada ovom pitanju."));
        return new Rezultat(odgovor.jeTacan(), konfiguracija.objasnjenje());
    }

    public record IgraPitanja(Long idAktivnosti, Integer idSadrzaja, java.util.List<Odgovor> odgovori) { }
    public record Odgovor(Long id, Integer idSadrzaja, Integer redniBroj) { }
    public record Potez(@NotNull @Positive Long idIzabranogOdgovora) { }
    public record Rezultat(boolean tacan, String objasnjenje) { }
}
