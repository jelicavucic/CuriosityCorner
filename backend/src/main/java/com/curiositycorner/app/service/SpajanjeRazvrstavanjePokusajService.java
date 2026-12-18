package com.curiositycorner.app.service;

import com.curiositycorner.app.dto.pokusaj.PotezResponse;
import com.curiositycorner.app.exception.ApiException;
import org.springframework.stereotype.Service;
import java.util.*;
import static org.springframework.http.HttpStatus.*;

@Service
public class SpajanjeRazvrstavanjePokusajService {
    private final PokusajAktivnostiService pokusaji;
    private final SpajanjeService spajanja;
    private final RazvrstavanjeService razvrstavanja;
    public SpajanjeRazvrstavanjePokusajService(PokusajAktivnostiService p, SpajanjeService s, RazvrstavanjeService r) {
        pokusaji = p; spajanja = s; razvrstavanja = r;
    }

    public PotezResponse spoj(long id, UUID zahtjev, int lijevo, int desno) {
        return pokusaji.evidentirajPotez(id, zahtjev, "spajanje-par", lijevo + ":" + desno, k -> {
            var parovi = spajanja.pronadji(k.idAktivnosti()).parovi();
            if (parovi.isEmpty() || parovi.stream().map(p -> p.idLijevogSadrzaja()).distinct().count() != parovi.size()
                    || parovi.stream().map(p -> p.idDesnogSadrzaja()).distinct().count() != parovi.size())
                throw new ApiException(CONFLICT, "Parovi moraju imati jedinstvene sadržaje.");
            if (parovi.stream().noneMatch(p -> p.idLijevogSadrzaja() == lijevo) || parovi.stream().noneMatch(p -> p.idDesnogSadrzaja() == desno))
                throw new ApiException(BAD_REQUEST, "Sadržaj ne pripada aktivnosti.");
            var raniji = k.prethodniPotezi().stream().filter(p -> p.vrsta().equals("spajanje-par")).toList();
            var tacni = raniji.stream().filter(PotezResponse::tacno).toList();
            if (tacni.stream().anyMatch(p -> p.sadrzaj().startsWith(lijevo + ":") || p.sadrzaj().endsWith(":" + desno)))
                throw new ApiException(CONFLICT, "Sadržaj je već spojen.");
            boolean tacno = parovi.stream().anyMatch(p -> p.idLijevogSadrzaja() == lijevo && p.idDesnogSadrzaja() == desno);
            return rezultat(k.maksimalniBodovi(), parovi.size(), tacni.size(), raniji, tacno);
        });
    }

    public PotezResponse razvrstaj(long id, UUID zahtjev, long stavka, long grupa) {
        return pokusaji.evidentirajPotez(id, zahtjev, "razvrstavanje-stavka", stavka + ":" + grupa, k -> {
            var grupe = razvrstavanja.pronadji(k.idAktivnosti()).grupe();
            var stavke = grupe.stream().flatMap(g -> g.stavke().stream()).toList();
            if (stavke.isEmpty()) throw new ApiException(CONFLICT, "Nema stavki za razvrstavanje.");
            if (stavke.stream().noneMatch(s -> s.id() == stavka) || grupe.stream().noneMatch(g -> g.id() == grupa))
                throw new ApiException(BAD_REQUEST, "Stavka ili grupa ne pripada aktivnosti.");
            var raniji = k.prethodniPotezi().stream().filter(p -> p.vrsta().equals("razvrstavanje-stavka")).toList();
            var tacni = raniji.stream().filter(PotezResponse::tacno).toList();
            if (tacni.stream().anyMatch(p -> p.sadrzaj().startsWith(stavka + ":")))
                throw new ApiException(CONFLICT, "Stavka je već razvrstana.");
            boolean tacno = grupe.stream().filter(g -> g.id() == grupa).flatMap(g -> g.stavke().stream()).anyMatch(s -> s.id() == stavka);
            return rezultat(k.maksimalniBodovi(), stavke.size(), tacni.size(), raniji, tacno);
        });
    }

    static PokusajAktivnostiService.ProvjerenRezultat rezultat(int maksimum, int ukupno, int tacnih, List<PotezResponse> raniji, boolean tacno) {
        if (!tacno) return new PokusajAktivnostiService.ProvjerenRezultat(false, 0, false);
        int greske = 0;
        for (int i = raniji.size() - 1; i >= 0 && !raniji.get(i).tacno(); i--) greske++;
        long dio = (long) maksimum * (tacnih + 1) / ukupno - (long) maksimum * tacnih / ukupno;
        return new PokusajAktivnostiService.ProvjerenRezultat(true, Math.max(0, dio - greske), tacnih + 1 == ukupno);
    }
}
