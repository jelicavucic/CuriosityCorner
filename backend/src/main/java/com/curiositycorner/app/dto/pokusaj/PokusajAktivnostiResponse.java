package com.curiositycorner.app.dto.pokusaj;

import java.time.LocalDateTime;
import java.util.List;
import com.curiositycorner.app.entity.PokusajIgre.Status;

public record PokusajAktivnostiResponse(long id, long idPokusajaIgre, long idAktivnosti, int redniBrojPokusaja,
                                        Status status, LocalDateTime vrijemePocetka, LocalDateTime vrijemeZavrsetka,
                                        Boolean tacno, long osvojeniBodovi, List<PotezResponse> potezi) { }
