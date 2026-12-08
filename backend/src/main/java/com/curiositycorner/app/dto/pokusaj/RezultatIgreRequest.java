package com.curiositycorner.app.dto.pokusaj;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;

public record RezultatIgreRequest(@NotNull UUID idZahtjeva, @NotNull @Size(max = 1000) List<@NotNull @Positive Long> pronadjeniId) { }
