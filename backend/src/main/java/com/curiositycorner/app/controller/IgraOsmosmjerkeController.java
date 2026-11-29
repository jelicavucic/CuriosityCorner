package com.curiositycorner.app.controller;

import com.curiositycorner.app.service.OsmosmjerkaService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;

@RestController
@RequestMapping("/api/aktivnosti/{id}/osmosmjerka")
public class IgraOsmosmjerkeController {
    private final OsmosmjerkaService osmosmjerke;

    public IgraOsmosmjerkeController(OsmosmjerkaService osmosmjerke) {
        this.osmosmjerke = osmosmjerke;
    }

    @CrossOrigin(origins = {"http://localhost:8081", "${MOBILE_DEV_ORIGIN:http://localhost:8081}"})
    @GetMapping
    public ResponseEntity<OsmosmjerkaService.PrikazZaIgru> prikaz(@PathVariable Long id) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(osmosmjerke.prikazZaIgru(id));
    }

    @CrossOrigin(origins = {"http://localhost:8081", "${MOBILE_DEV_ORIGIN:http://localhost:8081}"})
    @PostMapping("/provjera")
    public OsmosmjerkaService.RezultatPoteza provjeri(@PathVariable Long id, @Valid @RequestBody Potez potez) {
        return osmosmjerke.provjeriPutanju(id, potez.pocetniRed(), potez.pocetnaKolona(),
                potez.krajnjiRed(), potez.krajnjaKolona());
    }

    public record Potez(@NotNull @Min(0) Integer pocetniRed, @NotNull @Min(0) Integer pocetnaKolona,
                        @NotNull @Min(0) Integer krajnjiRed, @NotNull @Min(0) Integer krajnjaKolona) { }
}
