package com.curiositycorner.app.dto.pokusaj;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

public record PocetakIgreRequest(@NotNull @Positive Long idIgraca, @NotNull @Positive Long idIgrice,
                                @NotNull @Positive Long idNivoa) { }
