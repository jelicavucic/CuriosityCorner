package com.curiositycorner.app.controller;

import com.curiositycorner.app.repository.PokusajAktivnostiRepository;
import com.curiositycorner.app.service.PristupIgraca;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/pokusaji-igre/igraci/{igrac}/memorija")
public class RekordMemorijeController {
    private final PristupIgraca pristup;
    private final PokusajAktivnostiRepository pokusaji;

    public RekordMemorijeController(PristupIgraca pristup, PokusajAktivnostiRepository pokusaji) {
        this.pristup = pristup;
        this.pokusaji = pokusaji;
    }

    public record Rekord(Long vrijemeUMilisekundama) { }

    @GetMapping("/{aktivnost}/rekord")
    public Rekord rekord(@PathVariable long igrac, @PathVariable long aktivnost) {
        pristup.provjeri(igrac);
        Long mikrosekunde = pokusaji.najkraceVrijemeMemorijeMikrosekunde(igrac, aktivnost);
        return new Rekord(mikrosekunde == null ? null : mikrosekunde / 1000);
    }
}
