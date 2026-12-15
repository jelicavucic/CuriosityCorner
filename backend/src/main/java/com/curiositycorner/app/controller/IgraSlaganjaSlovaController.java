package com.curiositycorner.app.controller;

import com.curiositycorner.app.dto.slaganjeslova.*;
import com.curiositycorner.app.service.IgraSlaganjaSlovaService;
import jakarta.validation.Valid;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/pokusaji-aktivnosti/{id}")
public class IgraSlaganjaSlovaController {
    private final IgraSlaganjaSlovaService igra;

    public IgraSlaganjaSlovaController(IgraSlaganjaSlovaService igra) {
        this.igra = igra;
    }

    @GetMapping("/slaganje-slova")
    public ResponseEntity<SlaganjeSlovaZaIgranjeResponse> dohvati(@PathVariable long id) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(igra.dohvati(id));
    }

    @PostMapping("/slova")
    public SlovoResponse slovo(@PathVariable long id, @Valid @RequestBody SlovoRequest zahtjev) {
        return igra.slovo(id, zahtjev);
    }
}
