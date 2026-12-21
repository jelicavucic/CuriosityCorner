package com.curiositycorner.app.controller;

import com.curiositycorner.app.dto.pokusaj.PotezResponse;
import com.curiositycorner.app.service.MemorijaPokusajService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import org.springframework.web.bind.annotation.*;
import java.util.UUID;

@RestController
@RequestMapping("/api/pokusaji-aktivnosti/{id}/memorija")
public class MemorijaPokusajController {
    private final MemorijaPokusajService memorije;
    public MemorijaPokusajController(MemorijaPokusajService memorije) { this.memorije = memorije; }
    @GetMapping public MemorijaPokusajService.Prikaz dohvati(@PathVariable long id) { return memorije.dohvati(id); }
    @PostMapping("/potezi") public PotezResponse potez(@PathVariable long id, @Valid @RequestBody Potez zahtjev) {
        return memorije.odigraj(id, zahtjev.idZahtjeva(), zahtjev.prvaKartica(), zahtjev.drugaKartica());
    }
    public record Potez(@NotNull UUID idZahtjeva, @NotNull @Positive Long prvaKartica, @NotNull @Positive Long drugaKartica) { }
}
