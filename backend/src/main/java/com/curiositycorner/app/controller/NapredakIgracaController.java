package com.curiositycorner.app.controller;

import com.curiositycorner.app.dto.pokusaj.*;
import com.curiositycorner.app.service.*;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.web.bind.annotation.*;
import java.util.List;
import java.util.Map;
import java.util.HashMap;

@RestController
@RequestMapping("/api/igraci/{id}")
public class NapredakIgracaController {
    private final NapredakIgracaService napredak;
    private final RoditeljskiKutakPristup roditeljskiPristup;

    public NapredakIgracaController(NapredakIgracaService napredak, RoditeljskiKutakPristup roditeljskiPristup) {
        this.napredak = napredak;
        this.roditeljskiPristup = roditeljskiPristup;
    }

    // Za otključavanje nivoa dovoljan je zbir bodova po igrici.
    @GetMapping("/bodovi-igrica")
    public Map<Long, Long> bodoviIgrica(@PathVariable long id) {
        Map<Long, Long> bodovi = new HashMap<>();
        for (var nivo : napredak.napredak(id).nivoi()) {
            bodovi.merge(nivo.idIgrice(), nivo.najboljiBodovi(), Long::sum);
        }
        return bodovi;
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