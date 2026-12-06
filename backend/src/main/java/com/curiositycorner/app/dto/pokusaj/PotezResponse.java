package com.curiositycorner.app.dto.pokusaj;

public record PotezResponse(String idZahtjeva, String vrsta, String sadrzaj, boolean tacno,
                            long dodijeljeniBodovi, long osvojeniBodovi, boolean zavrsena) { }
