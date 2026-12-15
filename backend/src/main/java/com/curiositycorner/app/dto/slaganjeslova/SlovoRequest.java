package com.curiositycorner.app.dto.slaganjeslova;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import java.util.UUID;

public record SlovoRequest(@NotNull UUID idZahtjeva, @NotNull @PositiveOrZero Integer pozicija,
                           @NotBlank @Size(max = 2) String izabraniZnak) { }
