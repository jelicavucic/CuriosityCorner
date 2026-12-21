package com.curiositycorner.app.service;

import java.text.Normalizer;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.Random;
import java.util.regex.Pattern;

final class GeneratorMreze {
    private static final Pattern SLOVO = Pattern.compile("DŽ|LJ|NJ|\\p{L}");
    private static final List<String> ABECEDA = List.of("A", "B", "C", "Č", "Ć", "D", "Đ", "E", "F", "G", "H", "I", "J", "K", "L", "M", "N", "O", "P", "R", "S", "Š", "T", "U", "V", "Z", "Ž");
    private record Polozaj(int red, int kolona, int dr, int dk) { }
    private GeneratorMreze() { }

    static Optional<List<List<String>>> napravi(int redovi, int kolone, List<String> rijeci, Random random) {
        if (redovi <= 0 || kolone <= 0 || rijeci == null || rijeci.isEmpty() || rijeci.stream().anyMatch(r -> r == null || r.isBlank())) return Optional.empty();
        var slova = rijeci.stream().map(GeneratorMreze::slova).sorted((a, b) -> Integer.compare(b.size(), a.size())).toList();
        if (slova.stream().anyMatch(List::isEmpty)) return Optional.empty();
        for (int pokusaj = 0; pokusaj < 50; pokusaj++) {
            String[][] mreza = new String[redovi][kolone];
            boolean uspjelo = true;
            for (var rijec : slova) {
                var izbori = new ArrayList<Polozaj>();
                for (int r = 0; r < redovi; r++) for (int k = 0; k < kolone; k++)
                    for (int dr = -1; dr <= 1; dr++) for (int dk = -1; dk <= 1; dk++) {
                        if (dr == 0 && dk == 0) continue;
                        int krajR = r + dr * (rijec.size() - 1), krajK = k + dk * (rijec.size() - 1);
                        if (krajR < 0 || krajR >= redovi || krajK < 0 || krajK >= kolone) continue;
                        boolean odgovara = true;
                        for (int i = 0; i < rijec.size(); i++) {
                            String polje = mreza[r + i * dr][k + i * dk];
                            if (polje != null && !polje.equals(rijec.get(i))) { odgovara = false; break; }
                        }
                        if (odgovara) izbori.add(new Polozaj(r, k, dr, dk));
                    }
                if (izbori.isEmpty()) { uspjelo = false; break; }
                var izbor = izbori.get(random.nextInt(izbori.size()));
                for (int i = 0; i < rijec.size(); i++) mreza[izbor.red + i * izbor.dr][izbor.kolona + i * izbor.dk] = rijec.get(i);
            }
            if (uspjelo) {
                var rezultat = new ArrayList<List<String>>();
                for (var red : mreza) {
                    var noviRed = new ArrayList<String>();
                    for (String polje : red) noviRed.add(polje == null ? ABECEDA.get(random.nextInt(ABECEDA.size())) : polje);
                    rezultat.add(Collections.unmodifiableList(noviRed));
                }
                return Optional.of(List.copyOf(rezultat));
            }
        }
        return Optional.empty();
    }

    private static List<String> slova(String rijec) {
        var tekst = Normalizer.normalize(rijec.toUpperCase(Locale.ROOT), Normalizer.Form.NFC);
        return SLOVO.matcher(tekst).results().map(java.util.regex.MatchResult::group).toList();
    }
}
