package com.curiositycorner.app.dto.bajka;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.PositiveOrZero;

/**
 * Slušanje šalje posljednjaPozicijaSekunde, čitanje posljednjiZnak (broj slova bez razmaka
 * prije trenutne stranice, pa pamćenje ne zavisi od veličine ekrana). Bar jedno polje je obavezno;
 * polje koje nije poslano ostaje kako je bilo.
 */
public record PregledBajkeRequest(@PositiveOrZero @Max(86_400) Integer posljednjaPozicijaSekunde,
                                  @PositiveOrZero @Max(70_000) Integer posljednjiZnak) { }
