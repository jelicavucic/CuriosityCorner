package com.curiositycorner.app.dto.slaganjeslova;

import java.util.List;

/** Polja PotezResponse + potvrđena slova (pozicije koje je igrač pogodio). */
public record SlovoResponse(String idZahtjeva, String vrsta, String sadrzaj, boolean tacno,
                            long dodijeljeniBodovi, long osvojeniBodovi, boolean zavrsena,
                            List<PotvrdjenoSlovo> potvrdjenaSlova) { }
