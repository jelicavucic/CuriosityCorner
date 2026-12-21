package com.curiositycorner.app.service;

import com.curiositycorner.app.dto.memorija.MemorijaResponse;
import com.curiositycorner.app.dto.pokusaj.PotezResponse;
import com.curiositycorner.app.entity.KarticaMemorije;
import com.curiositycorner.app.exception.ApiException;
import com.curiositycorner.app.repository.KarticaMemorijeRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.*;
import static org.springframework.http.HttpStatus.*;

@Service
public class MemorijaPokusajService {
    private static final String VRSTA = "memorija-par";
    private final PokusajAktivnostiService pokusaji;
    private final MemorijaService memorije;
    private final KarticaMemorijeRepository kartice;

    public MemorijaPokusajService(PokusajAktivnostiService pokusaji, MemorijaService memorije,
                                 KarticaMemorijeRepository kartice) {
        this.pokusaji = pokusaji; this.memorije = memorije; this.kartice = kartice;
    }

    public record Prikaz(MemorijaResponse memorija, List<Long> pronadjeneKartice,
                         int brojPoteza, long osvojeniBodovi) { }

    @Transactional(readOnly = true)
    public Prikaz dohvati(long id) {
        var pokusaj = pokusaji.dohvati(id);
        var memorija = memorije.pronadji(pokusaj.idAktivnosti());
        var raspored = new ArrayList<>(memorija.kartice());
        Collections.shuffle(raspored, new Random(id));
        memorija = new MemorijaResponse(memorija.idAktivnosti(), memorija.brojKolona(), memorija.vrijemeZaRjesavanje(), memorija.parovi(), raspored);
        var nadjene = pronadjene(pokusaj.potezi());
        int brojPoteza = (int) pokusaj.potezi().stream().filter(p -> VRSTA.equals(p.vrsta())).count();
        return new Prikaz(memorija, nadjene.stream().sorted().toList(), brojPoteza, pokusaj.osvojeniBodovi());
    }

    public PotezResponse odigraj(long id, UUID zahtjev, long prva, long druga) {
        if (prva == druga) throw new ApiException(BAD_REQUEST, "Izaberi dvije različite kartice.");
        long manja = Math.min(prva, druga), veca = Math.max(prva, druga);
        return pokusaji.evidentirajPotez(id, zahtjev, VRSTA, manja + ":" + veca, kontekst -> {
            memorije.pronadji(kontekst.idAktivnosti());
            var sve = kartice.findByIdAktivnostiOrderByBrojParaAscIdAsc(kontekst.idAktivnosti());
            var prvaKartica = sve.stream().filter(k -> k.getId() == manja).findFirst()
                    .orElseThrow(() -> new ApiException(BAD_REQUEST, "Kartica ne pripada aktivnosti."));
            var drugaKartica = sve.stream().filter(k -> k.getId() == veca).findFirst()
                    .orElseThrow(() -> new ApiException(BAD_REQUEST, "Kartica ne pripada aktivnosti."));
            var poParu = new HashMap<Integer, Integer>();
            sve.forEach(k -> poParu.merge(k.getBrojPara(), 1, Integer::sum));
            if (poParu.isEmpty() || poParu.values().stream().anyMatch(broj -> broj != 2))
                throw new ApiException(CONFLICT, "Memorija nema ispravno podešene parove.");
            var nadjene = pronadjene(kontekst.prethodniPotezi());
            if (nadjene.contains(manja) || nadjene.contains(veca))
                throw new ApiException(CONFLICT, "Kartica je već pronađena.");
            boolean tacno = Objects.equals(prvaKartica.getBrojPara(), drugaKartica.getBrojPara());
            if (!tacno) return new PokusajAktivnostiService.ProvjerenRezultat(false, 0, false);
            int prije = nadjene.size() / 2, ukupno = poParu.size();
            long bodovi = (long) kontekst.maksimalniBodovi() * (prije + 1) / ukupno
                    - (long) kontekst.maksimalniBodovi() * prije / ukupno;
            return new PokusajAktivnostiService.ProvjerenRezultat(true, bodovi, prije + 1 == ukupno);
        });
    }

    private Set<Long> pronadjene(List<PotezResponse> potezi) {
        var nadjene = new HashSet<Long>();
        for (var potez : potezi) {
            if (!VRSTA.equals(potez.vrsta()) || !potez.tacno()) continue;
            var dijelovi = potez.sadrzaj().split(":");
            if (dijelovi.length != 2) continue;
            try { nadjene.add(Long.parseLong(dijelovi[0])); nadjene.add(Long.parseLong(dijelovi[1])); }
            catch (NumberFormatException ignored) { }
        }
        return nadjene;
    }
}
