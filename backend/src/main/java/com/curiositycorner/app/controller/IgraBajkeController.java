package com.curiositycorner.app.controller;

import com.curiositycorner.app.dto.bajka.*;
import com.curiositycorner.app.dto.pokusaj.PotezResponse;
import com.curiositycorner.app.service.IgraBajkeService;
import jakarta.validation.Valid;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/pokusaji-aktivnosti/{id}")
public class IgraBajkeController {
    private final IgraBajkeService igra;

    public IgraBajkeController(IgraBajkeService igra) {
        this.igra = igra;
    }

    @GetMapping("/bajka")
    public ResponseEntity<BajkaZaIgranjeResponse> dohvati(@PathVariable long id) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(igra.dohvati(id));
    }

    @PutMapping("/pregled-bajke")
    public PregledBajkeResponse pregled(@PathVariable long id, @Valid @RequestBody PregledBajkeRequest zahtjev) {
        return igra.spremiPoziciju(id, zahtjev);
    }

    @PostMapping("/zavrsetak-bajke")
    public PotezResponse zavrsetak(@PathVariable long id, @Valid @RequestBody ZavrsetakBajkeRequest zahtjev) {
        return igra.zavrsetak(id, zahtjev);
    }
}
