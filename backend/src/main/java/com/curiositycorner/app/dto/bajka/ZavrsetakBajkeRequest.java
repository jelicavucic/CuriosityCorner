package com.curiositycorner.app.dto.bajka;

import jakarta.validation.constraints.NotNull;
import java.util.UUID;

public record ZavrsetakBajkeRequest(@NotNull UUID idZahtjeva) { }
