package com.curiositycorner.app.dto.slaganjeslova;

import java.util.List;

/** Javni podaci za igranje: ne sadrži ciljni tekst, samo ponuđena slova i oblik riječi. */
public record SlaganjeSlovaZaIgranjeResponse(int brojSlova, List<Integer> duzineRijeci,
                                             List<String> ponudjenaSlova, String putanjaSlike,
                                             long maksimalniBodovi, List<PotvrdjenoSlovo> potvrdjenaSlova) { }
