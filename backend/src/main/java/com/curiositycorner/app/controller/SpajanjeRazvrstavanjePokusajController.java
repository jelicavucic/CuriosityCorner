package com.curiositycorner.app.controller;

import com.curiositycorner.app.dto.pokusaj.PotezResponse;
import com.curiositycorner.app.service.SpajanjeRazvrstavanjePokusajService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.web.bind.annotation.*;
import java.util.UUID;

@RestController
@RequestMapping("/api/pokusaji-aktivnosti/{id}")
public class SpajanjeRazvrstavanjePokusajController {
    private final SpajanjeRazvrstavanjePokusajService servis;
    public SpajanjeRazvrstavanjePokusajController(SpajanjeRazvrstavanjePokusajService servis) { this.servis = servis; }
    public record Spoj(@NotNull UUID idZahtjeva, @NotNull @Positive Integer idLijevogSadrzaja, @NotNull @Positive Integer idDesnogSadrzaja) { }
    public record Stavka(@NotNull UUID idZahtjeva, @NotNull @Positive Long idStavke, @NotNull @Positive Long idGrupe) { }
    @PostMapping("/spajanje/potezi") public PotezResponse spoj(@PathVariable long id, @Valid @RequestBody Spoj p) {
        return servis.spoj(id, p.idZahtjeva(), p.idLijevogSadrzaja(), p.idDesnogSadrzaja());
    }
    @PostMapping("/razvrstavanje/potezi") public PotezResponse stavka(@PathVariable long id, @Valid @RequestBody Stavka p) {
        return servis.razvrstaj(id, p.idZahtjeva(), p.idStavke(), p.idGrupe());
    }
}
