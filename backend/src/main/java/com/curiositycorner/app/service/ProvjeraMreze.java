package com.curiositycorner.app.service;

import java.text.Normalizer;
import java.util.List;
import java.util.Locale;
import java.util.Optional;

final class ProvjeraMreze {
    record Putanja(int pocetniRed, int pocetnaKolona, int krajnjiRed, int krajnjaKolona) { }
    private ProvjeraMreze() { }

    static Optional<String> procitaj(List<List<String>> mreza, Putanja p) {
        int dr = p.krajnjiRed - p.pocetniRed, dk = p.krajnjaKolona - p.pocetnaKolona;
        if (dr != 0 && dk != 0 && Math.abs(dr) != Math.abs(dk)) return Optional.empty();
        int duzina = Math.max(Math.abs(dr), Math.abs(dk));
        if (duzina > Math.max(mreza.size(), mreza.stream().mapToInt(List::size).max().orElse(0))) return Optional.empty();
        var tekst = new StringBuilder();
        for (int i = 0; i <= duzina; i++) {
            int r = p.pocetniRed + Integer.signum(dr) * i, k = p.pocetnaKolona + Integer.signum(dk) * i;
            if (r < 0 || r >= mreza.size() || k < 0 || k >= mreza.get(r).size()) return Optional.empty();
            tekst.append(mreza.get(r).get(k));
        }
        return Optional.of(normalizuj(tekst.toString()));
    }

    static String normalizuj(String tekst) {
        return Normalizer.normalize(tekst.toUpperCase(Locale.ROOT), Normalizer.Form.NFC);
    }
}
