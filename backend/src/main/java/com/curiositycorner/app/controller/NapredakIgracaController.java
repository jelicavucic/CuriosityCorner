package com.curiositycorner.app.controller;

import com.curiositycorner.app.dto.pokusaj.*;
import com.curiositycorner.app.service.*;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api/igraci/{id}")
public class NapredakIgracaController {
    private final NapredakIgracaService napredak;
    private final RoditeljskiKutakPristup roditeljskiPristup;

    public NapredakIgracaController(NapredakIgracaService napredak, RoditeljskiKutakPristup roditeljskiPristup) {
        this.napredak = napredak;
        this.roditeljskiPristup = roditeljskiPristup;
    }

    @GetMapping("/napredak")
    public NapredakResponse napredak(@PathVariable long id, HttpServletRequest request) {
        roditeljskiPristup.provjeri(request);
        return napredak.napredak(id);
    }

    @GetMapping("/pokusaji-igre")
    public List<PokusajIgreResponse> historija(@PathVariable long id, HttpServletRequest request) {
        roditeljskiPristup.provjeri(request);
        return napredak.historija(id);
    }
}