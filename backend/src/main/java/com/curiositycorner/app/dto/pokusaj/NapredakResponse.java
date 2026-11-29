package com.curiositycorner.app.dto.pokusaj;

import java.util.List;

public record NapredakResponse(long idIgraca, int brojZavrsenihNivoa, long ukupniBodovi, List<Nivo> nivoi) {
    public record Nivo(long idIgrice, long idNivoa, long najboljiBodovi) { }
}
