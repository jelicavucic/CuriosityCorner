package com.curiositycorner.app.service;

import org.junit.jupiter.api.Test;
import java.util.List;
import static org.junit.jupiter.api.Assertions.*;

class SlaganjeSlovaPravilaTests {
    @Test
    void slovaPreskacuRazmakeIVelikaSuSlova() {
        assertEquals(List.of("M", "A", "Š", "I", "N", "A"), SlaganjeSlovaPravila.slova("Maš ina"));
        assertEquals(List.of("Ž", "A", "B", "A"), SlaganjeSlovaPravila.slova("žaba!"));
    }

    @Test
    void razlaganjeNaRijeci() {
        assertEquals(List.of(4, 4), SlaganjeSlovaPravila.duzineRijeci("Mali  medo"));
        assertEquals(List.of(3), SlaganjeSlovaPravila.duzineRijeci(" pas "));
    }

    @Test
    void ponudjenaSlovaSuStalnaIRazlicitaOdRjesenja() {
        var slova = SlaganjeSlovaPravila.slova("PAS");
        var prva = SlaganjeSlovaPravila.ponudjenaSlova(slova, 7);
        assertEquals(prva, SlaganjeSlovaPravila.ponudjenaSlova(slova, 7));
        assertNotEquals(slova, prva);
        assertEquals(slova.stream().sorted().toList(), prva.stream().sorted().toList());
    }

    @Test
    void bodoviSeZbrajajuUMaksimum() {
        for (int n = 1; n <= 12; n++) {
            long zbir = 0;
            for (int k = 1; k <= n; k++) zbir += SlaganjeSlovaPravila.bodoviZaUnos(10, k, n);
            assertEquals(10, zbir, "n=" + n);
        }
    }
}
