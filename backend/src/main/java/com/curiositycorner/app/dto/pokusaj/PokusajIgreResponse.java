package com.curiositycorner.app.dto.pokusaj;

import java.time.LocalDateTime;
import java.util.List;
import com.curiositycorner.app.entity.PokusajIgre.Status;

public record PokusajIgreResponse(long id, long idIgraca, long idIgrice, long idNivoa, Status status,
                                  LocalDateTime vrijemePocetka, LocalDateTime vrijemeZavrsetka,
                                  long osvojeniBodovi, long maksimalniBodovi,
                                  List<PokusajAktivnostiResponse> aktivnosti) { }
