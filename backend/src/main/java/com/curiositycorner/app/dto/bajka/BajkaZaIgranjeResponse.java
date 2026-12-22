package com.curiositycorner.app.dto.bajka;

public record BajkaZaIgranjeResponse(String naslov, String tekst, String putanjaNaslovneSlike,
                                     String putanjaAudioZapisa, int posljednjaPozicijaSekunde,
                                     int posljednjiZnak, long maksimalniBodovi, boolean zavrseno) { }
