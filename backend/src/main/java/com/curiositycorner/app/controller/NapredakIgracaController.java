package com.curiositycorner.app.controller;

import com.curiositycorner.app.dto.pokusaj.*;
import com.curiositycorner.app.service.*;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api/igraci/{id}")
public class NapredakIgracaController {
    private final NapredakIgracaService napredak;

    public NapredakIgracaController(NapredakIgracaService napredak) {
        this.napredak = napredak;
    }

    @GetMapping("/napredak")
    public NapredakResponse napredak(@PathVariable long id) {
        return napredak.napredak(id);
    }

    @GetMapping("/pokusaji-igre")
    public List<PokusajIgreResponse> historija(@PathVariable long id) {
        return napredak.historija(id);
    }
}
