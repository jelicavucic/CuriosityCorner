package com.curiositycorner.app.service;

import org.junit.jupiter.api.Test;
import java.util.List;
import java.util.Random;
import static org.junit.jupiter.api.Assertions.*;

class GeneratorMrezeTests {
    @Test
    void postavljaRijeciUDatimDimenzijamaIUkljucujeDvoslove() {
        var mreza = GeneratorMreze.napravi(8, 8, List.of("BANANA", "LJUBAV", "NJIVA", "DŽEM"), new Random(42)).orElseThrow();
        assertEquals(8, mreza.size());
        assertTrue(mreza.stream().allMatch(red -> red.size() == 8 && red.stream().allMatch(s -> s != null && !s.isBlank())));
        assertTrue(sadrzi(mreza, List.of("B", "A", "N", "A", "N", "A")));
        assertTrue(sadrzi(mreza, List.of("LJ", "U", "B", "A", "V")));
        assertTrue(sadrzi(mreza, List.of("NJ", "I", "V", "A")));
        assertTrue(sadrzi(mreza, List.of("DŽ", "E", "M")));
    }

    @Test
    void prijavljujeDaSePredugackaRijecNeMozePostaviti() {
        assertTrue(GeneratorMreze.napravi(2, 2, List.of("BANANA"), new Random(1)).isEmpty());
    }

    private boolean sadrzi(List<List<String>> mreza, List<String> rijec) {
        for (int r = 0; r < mreza.size(); r++) for (int k = 0; k < mreza.get(r).size(); k++)
            for (int dr = -1; dr <= 1; dr++) for (int dk = -1; dk <= 1; dk++) {
                if (dr == 0 && dk == 0) continue;
                int red = r + dr * (rijec.size() - 1), kolona = k + dk * (rijec.size() - 1);
                if (red < 0 || red >= mreza.size() || kolona < 0 || kolona >= mreza.get(red).size()) continue;
                boolean odgovara = true;
                for (int i = 0; i < rijec.size(); i++)
                    if (!mreza.get(r + dr * i).get(k + dk * i).equals(rijec.get(i))) { odgovara = false; break; }
                if (odgovara) return true;
            }
        return false;
    }
}
