package com.curiositycorner.app.dto.pokusaj;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

public record PocetakAktivnostiRequest(@NotNull @Positive Long idAktivnosti) { }
