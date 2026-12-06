package com.curiositycorner.app.dto.pokusaj;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import java.util.UUID;

public record OdgovorRequest(@NotNull UUID idZahtjeva, @NotNull @Positive Long idIzabranogOdgovora) { }
