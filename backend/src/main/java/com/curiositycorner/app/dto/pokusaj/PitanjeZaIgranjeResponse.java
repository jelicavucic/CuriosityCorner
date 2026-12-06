package com.curiositycorner.app.dto.pokusaj;

import java.util.List;

public record PitanjeZaIgranjeResponse(int idSadrzaja, List<Odgovor> odgovori) {
    public record Odgovor(long id, int idSadrzaja) { }
}
