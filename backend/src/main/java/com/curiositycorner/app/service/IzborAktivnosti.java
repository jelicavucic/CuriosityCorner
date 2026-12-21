package com.curiositycorner.app.service;

import com.curiositycorner.app.entity.Aktivnost;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Random;
import java.util.HashSet;
import java.util.Set;

final class IzborAktivnosti {
    private static final int MAKSIMALNO = 5;

    private IzborAktivnosti() { }

    static List<Aktivnost> odaberi(List<Aktivnost> dostupne, Random random) {
        return odaberi(dostupne, List.of(), random);
    }

    static List<Aktivnost> odaberi(List<Aktivnost> dostupne, List<Long> prethodne, Random random) {
        var izmijesane = new ArrayList<>(dostupne);
        Collections.shuffle(izmijesane, random);
        var izbor = new ArrayList<Aktivnost>();
        var tipovi = new HashSet<Long>();
        for (var aktivnost : izmijesane) {
            Long tip = aktivnost.getTip() == null ? null : aktivnost.getTip().getId();
            if (tipovi.add(tip)) izbor.add(aktivnost);
            if (izbor.size() == MAKSIMALNO) break;
        }
        for (var aktivnost : izmijesane) {
            if (izbor.size() == MAKSIMALNO) break;
            if (!izbor.contains(aktivnost)) izbor.add(aktivnost);
        }

        // Sačuvaj najveći mogući broj tipova, a ako je moguće promijeni i skup aktivnosti.
        Set<Long> stariSkup = new HashSet<>(prethodne);
        if (!prethodne.isEmpty() && izbor.size() < dostupne.size()
                && stariSkup.equals(new HashSet<>(izbor.stream().map(Aktivnost::getId).toList()))) {
            int brojTipova = brojTipova(izbor);
            vanjska: for (var zamjena : izmijesane) {
                if (izbor.contains(zamjena)) continue;
                for (int i = 0; i < izbor.size(); i++) {
                    var kandidat = new ArrayList<>(izbor);
                    kandidat.set(i, zamjena);
                    if (brojTipova(kandidat) == brojTipova) {
                        izbor = kandidat;
                        break vanjska;
                    }
                }
            }
        }
        Collections.shuffle(izbor, random);
        if (izbor.size() > 1 && izbor.stream().map(Aktivnost::getId).toList().equals(prethodne)) {
            Collections.swap(izbor, 0, 1);
        }
        return List.copyOf(izbor);
    }

    private static int brojTipova(List<Aktivnost> aktivnosti) {
        return (int) aktivnosti.stream().map(a -> a.getTip() == null ? null : a.getTip().getId()).distinct().count();
    }
}
