package com.curiositycorner.app.dto.bajka;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;

public record PregledBajkeRequest(@NotNull @PositiveOrZero @Max(86_400) Integer posljednjaPozicijaSekunde) { }
