package com.curiositycorner.app.service;

import com.curiositycorner.app.entity.Aktivnost;
import com.curiositycorner.app.entity.TipAktivnosti;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;
import java.util.List;
import java.util.Random;
import java.util.stream.IntStream;
import static org.junit.jupiter.api.Assertions.*;

class IzborAktivnostiTests {
    private Aktivnost aktivnost(long id, long tipId) throws Exception {
        var konstruktor = TipAktivnosti.class.getDeclaredConstructor();
        konstruktor.setAccessible(true);
        var tip = konstruktor.newInstance();
        ReflectionTestUtils.setField(tip, "id", tipId);
        var aktivnost = new Aktivnost(null, tip, (int) id, null, null, 10);
        ReflectionTestUtils.setField(aktivnost, "id", id);
        return aktivnost;
    }

    @Test
    void prednostDajeRazlicitimTipovimaIMijenjaPrethodniIzbor() throws Exception {
        var sve = List.of(aktivnost(1, 1), aktivnost(2, 1), aktivnost(3, 2),
                aktivnost(4, 3), aktivnost(5, 4), aktivnost(6, 5));
        var prethodni = List.of(1L, 3L, 4L, 5L, 6L);
        var izbor = IzborAktivnosti.odaberi(sve, prethodni, new Random(12));
        assertEquals(5, izbor.stream().map(a -> a.getTip().getId()).distinct().count());
        assertNotEquals(new java.util.HashSet<>(prethodni),
                new java.util.HashSet<>(izbor.stream().map(Aktivnost::getId).toList()));
    }

    @Test
    void mijenjaRedoslijedKadSveAktivnostiMorajuOstati() throws Exception {
        var sve = List.of(aktivnost(1, 1), aktivnost(2, 2));
        var prethodni = List.of(1L, 2L);
        var izbor = IzborAktivnosti.odaberi(sve, prethodni, new Random(1));
        assertEquals(List.of(2L, 1L), izbor.stream().map(Aktivnost::getId).toList());
    }
    @Test
    void biraNajvisePetBezDupliranjaIZadrzavaUlaznuListu() {
        var sve = IntStream.range(0, 9).mapToObj(i -> new Aktivnost(null, null, i, null, null, 10)).toList();
        var izbor = IzborAktivnosti.odaberi(sve, new Random(123));
        assertEquals(5, izbor.size());
        assertEquals(5, izbor.stream().distinct().count());
        assertTrue(sve.containsAll(izbor));
        assertEquals(9, sve.size());
    }

    @Test
    void biraSveKadIhImaManjeOdPet() {
        var sve = List.of(new Aktivnost(null, null, 1, null, null, 10),
                new Aktivnost(null, null, 2, null, null, 10));
        var izbor = IzborAktivnosti.odaberi(sve, new Random(42));
        assertEquals(2, izbor.size());
        assertTrue(izbor.containsAll(sve));
        assertTrue(IzborAktivnosti.odaberi(List.of(), new Random(1)).isEmpty());
    }
}
