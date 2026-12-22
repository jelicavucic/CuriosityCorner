package com.curiositycorner.app.service;

import com.curiositycorner.app.dto.pokusaj.PotezResponse;
import com.curiositycorner.app.dto.slaganjeslova.*;
import com.curiositycorner.app.entity.PostavljenoSlovo;
import com.curiositycorner.app.exception.ApiException;
import com.curiositycorner.app.repository.AktivnostRepository;
import com.curiositycorner.app.repository.PostavljenoSlovoRepository;
import com.curiositycorner.app.repository.SlaganjeSlovaRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

import static com.curiositycorner.app.service.SlaganjeSlovaPravila.*;
import static org.springframework.http.HttpStatus.*;

@Service
public class IgraSlaganjaSlovaService {
    static final String VRSTA = "slova";

    private final PokusajAktivnostiService pokusaji;
    private final SlaganjeSlovaRepository slaganja;
    private final PostavljenoSlovoRepository postavljena;
    private final AktivnostRepository aktivnosti;

    public IgraSlaganjaSlovaService(PokusajAktivnostiService pokusaji, SlaganjeSlovaRepository slaganja,
                                    PostavljenoSlovoRepository postavljena, AktivnostRepository aktivnosti) {
        this.pokusaji = pokusaji;
        this.slaganja = slaganja;
        this.postavljena = postavljena;
        this.aktivnosti = aktivnosti;
    }

    /** Podaci za igranje i obnovu ekrana. Ne otkriva redoslijed slova. */
    @Transactional(readOnly = true)
    public SlaganjeSlovaZaIgranjeResponse dohvati(long id) {
        long idAktivnosti = pokusaji.dohvati(id).idAktivnosti(); // provjerava vlasnika profila
        var konfiguracija = slaganja.findById(idAktivnosti)
                .orElseThrow(() -> new ApiException(NOT_FOUND, "Slaganje slova nije pronađeno."));
        var slova = slova(konfiguracija.getCiljniTekst());
        return new SlaganjeSlovaZaIgranjeResponse(slova.size(), duzineRijeci(konfiguracija.getCiljniTekst()),
                ponudjenaSlova(slova, idAktivnosti), konfiguracija.getPutanjaSlike(),
                maksimalniBodovi(idAktivnosti), potvrdjena(id));
    }

    public SlovoResponse slovo(long id, SlovoRequest zahtjev) {
        String znak = normaliziraj(zahtjev.izabraniZnak().strip());
        if (znak.codePointCount(0, znak.length()) != 1) {
            throw new ApiException(BAD_REQUEST, "Izabrani znak mora biti jedno slovo.");
        }
        int pozicija = zahtjev.pozicija();

        PotezResponse potez = pokusaji.evidentirajPotez(id, zahtjev.idZahtjeva(), VRSTA,
                pozicija + ":" + znak, kontekst -> {
                    var konfiguracija = slaganja.findById(kontekst.idAktivnosti())
                            .orElseThrow(() -> new ApiException(BAD_REQUEST, "Aktivnost nije slaganje slova."));
                    var slova = slova(konfiguracija.getCiljniTekst());
                    if (pozicija >= slova.size()) {
                        throw new ApiException(BAD_REQUEST, "Pozicija ne postoji u ciljnom tekstu.");
                    }
                    var dosadasnji = postavljena.findByIdPokusajaAktivnostiOrderByRedniBrojPotezaAsc(id);
                    long vecPotvrdjeno = dosadasnji.stream().filter(PostavljenoSlovo::isTacno)
                            .map(PostavljenoSlovo::getPozicija).distinct().count();
                    boolean pozicijaZauzeta = dosadasnji.stream()
                            .anyMatch(s -> s.isTacno() && s.getPozicija() == pozicija);

                    String ocekivano = slova.get(pozicija);
                    boolean tacno = ocekivano.equals(znak);
                    postavljena.save(new PostavljenoSlovo(id, pozicija, znak, ocekivano,
                            dosadasnji.size() + 1, tacno));

                    // Bodove dobija samo prvi tačan unos za poziciju; ponovljeni unos ne daje bodove.
                    if (!tacno || pozicijaZauzeta) {
                        return new PokusajAktivnostiService.ProvjerenRezultat(tacno, 0, false);
                    }
                    int redni = (int) vecPotvrdjeno + 1;
                    return new PokusajAktivnostiService.ProvjerenRezultat(true,
                            bodoviZaUnos(kontekst.maksimalniBodovi(), redni, slova.size()), redni == slova.size());
                });

        return new SlovoResponse(potez.idZahtjeva(), potez.vrsta(), potez.sadrzaj(), potez.tacno(),
                potez.dodijeljeniBodovi(), potez.osvojeniBodovi(), potez.zavrsena(), potvrdjena(id));
    }

    private long maksimalniBodovi(long idAktivnosti) {
        var aktivnost = aktivnosti.findById(idAktivnosti)
                .orElseThrow(() -> new ApiException(NOT_FOUND, "Aktivnost nije pronađena."));
        long bodovi = aktivnost.getBrojBodova();
        return bodovi;
    }

    private List<PotvrdjenoSlovo> potvrdjena(long id) {
        Map<Integer, String> poPoziciji = new TreeMap<>();
        for (var s : postavljena.findByIdPokusajaAktivnostiOrderByRedniBrojPotezaAsc(id)) {
            if (s.isTacno()) poPoziciji.putIfAbsent(s.getPozicija(), s.getIzabraniZnak());
        }
        return poPoziciji.entrySet().stream().map(e -> new PotvrdjenoSlovo(e.getKey(), e.getValue()))
                .sorted(Comparator.comparingInt(PotvrdjenoSlovo::pozicija)).toList();
    }
}
