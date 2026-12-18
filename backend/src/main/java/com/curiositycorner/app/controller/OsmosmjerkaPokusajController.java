package com.curiositycorner.app.controller;

import com.curiositycorner.app.dto.pokusaj.PotezResponse;
import com.curiositycorner.app.service.OsmosmjerkaPokusajService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import org.springframework.web.bind.annotation.*;
import java.util.UUID;

@RestController
@RequestMapping("/api/pokusaji-aktivnosti/{id}/osmosmjerka")
public class OsmosmjerkaPokusajController {
    private final OsmosmjerkaPokusajService osmosmjerke;
    public OsmosmjerkaPokusajController(OsmosmjerkaPokusajService osmosmjerke) { this.osmosmjerke = osmosmjerke; }

    @GetMapping
    public OsmosmjerkaPokusajService.Prikaz dohvati(@PathVariable long id) { return osmosmjerke.dohvati(id); }

    @PostMapping("/potezi")
    public PotezResponse potez(@PathVariable long id, @Valid @RequestBody Potez zahtjev) {
        return osmosmjerke.odigraj(id, zahtjev.idZahtjeva(), zahtjev.pocetniRed(), zahtjev.pocetnaKolona(),
                zahtjev.krajnjiRed(), zahtjev.krajnjaKolona());
    }

    @PostMapping("/zavrsetak")
    public PotezResponse zavrsetak(@PathVariable long id, @Valid @RequestBody Zavrsetak zahtjev) {
        return osmosmjerke.zavrsiDjelimicno(id, zahtjev.idZahtjeva());
    }

    public record Zavrsetak(@NotNull UUID idZahtjeva) { }

    public record Potez(@NotNull UUID idZahtjeva, @NotNull @Min(0) @Max(1000) Integer pocetniRed,
                        @NotNull @Min(0) @Max(1000) Integer pocetnaKolona, @NotNull @Min(0) @Max(1000) Integer krajnjiRed,
                        @NotNull @Min(0) @Max(1000) Integer krajnjaKolona) { }
}
