package com.curiositycorner.app.service;

import java.text.Normalizer;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Locale;
import java.util.Random;

/**
 * Čista pravila slaganja slova (bez baze i Springa).
 * Slovo je jedan znak: LJ, NJ i DŽ su dva slova (dvije pločice) dok tim ne odluči drugačije.
 * Razmaci i znakovi koji nisu slova ne zauzimaju poziciju.
 */
final class SlaganjeSlovaPravila {
    private SlaganjeSlovaPravila() { }

    static String normaliziraj(String tekst) {
        return Normalizer.normalize(tekst, Normalizer.Form.NFC).toUpperCase(Locale.ROOT);
    }

    /** Slova ciljnog teksta redom; indeks u listi je `pozicija` iz zahtjeva. */
    static List<String> slova(String ciljniTekst) {
        var rezultat = new ArrayList<String>();
        normaliziraj(ciljniTekst).codePoints().filter(Character::isLetter)
                .forEach(cp -> rezultat.add(new String(Character.toChars(cp))));
        return rezultat;
    }

    /** Dužine riječi (broj slova), da ekran zna gdje ostaviti razmak. */
    static List<Integer> duzineRijeci(String ciljniTekst) {
        var duzine = new ArrayList<Integer>();
        int[] trenutna = {0};
        normaliziraj(ciljniTekst).codePoints().forEach(cp -> {
            if (Character.isLetter(cp)) {
                trenutna[0]++;
            } else if (trenutna[0] > 0) {
                duzine.add(trenutna[0]);
                trenutna[0] = 0;
            }
        });
        if (trenutna[0] > 0) duzine.add(trenutna[0]);
        return duzine;
    }

    /** Stalan (isti pri svakom dohvatu) raspored ponuđenih slova; nije jednak rješenju ako to može. */
    static List<String> ponudjenaSlova(List<String> slova, long sjeme) {
        var mijesana = new ArrayList<>(slova);
        Collections.shuffle(mijesana, new Random(sjeme));
        if (mijesana.equals(slova) && slova.stream().distinct().count() > 1) {
            Collections.rotate(mijesana, 1);
        }
        return mijesana;
    }

    /** Bodovi za k-ti (1..n) novi tačan unos; zbir svih n unosa je tačno maksimum. */
    static long bodoviZaUnos(long maksimum, int k, int n) {
        return maksimum * k / n - maksimum * (k - 1) / n;
    }
}
