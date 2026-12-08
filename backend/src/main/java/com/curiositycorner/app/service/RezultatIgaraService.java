package com.curiositycorner.app.service;

import com.curiositycorner.app.dto.pokusaj.PotezResponse;
import com.curiositycorner.app.dto.pokusaj.RezultatIgreRequest;
import com.curiositycorner.app.entity.KarticaMemorije;
import com.curiositycorner.app.entity.SkrivenaRijec;
import com.curiositycorner.app.exception.ApiException;
import com.curiositycorner.app.repository.KarticaMemorijeRepository;
import com.curiositycorner.app.repository.SkrivenaRijecRepository;
import org.springframework.stereotype.Service;

import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

import static org.springframework.http.HttpStatus.BAD_REQUEST;

@Service
public class RezultatIgaraService {
    private final PokusajAktivnostiService pokusaji;
    private final MemorijaService memorije;
    private final OsmosmjerkaService osmosmjerke;
    private final KarticaMemorijeRepository kartice;
    private final SkrivenaRijecRepository rijeci;

    public RezultatIgaraService(PokusajAktivnostiService pokusaji, MemorijaService memorije,
                               OsmosmjerkaService osmosmjerke, KarticaMemorijeRepository kartice,
                               SkrivenaRijecRepository rijeci) {
        this.pokusaji = pokusaji;
        this.memorije = memorije;
        this.osmosmjerke = osmosmjerke;
        this.kartice = kartice;
        this.rijeci = rijeci;
    }

    public PotezResponse memorija(long idPokusaja, RezultatIgreRequest zahtjev) {
        List<Long> poslani = provjeriId(zahtjev.pronadjeniId());
        return pokusaji.evidentirajPotez(idPokusaja, zahtjev.idZahtjeva(), "rezultat-memorije",
                kanonski(poslani), kontekst -> {
                    memorije.pronadji(kontekst.idAktivnosti());
                    var sve = kartice.findByIdAktivnostiOrderByBrojParaAscIdAsc(kontekst.idAktivnosti());
                    Set<Long> dozvoljeni = sve.stream().map(KarticaMemorije::getId).collect(Collectors.toSet());
                    if (dozvoljeni.isEmpty() || !dozvoljeni.equals(new HashSet<>(poslani))) {
                        throw new ApiException(BAD_REQUEST, "Za završetak memorije potrebne su sve kartice aktivnosti.");
                    }
                    return new PokusajAktivnostiService.ProvjerenRezultat(true, kontekst.maksimalniBodovi(), true);
                });
    }

    public PotezResponse osmosmjerka(long idPokusaja, RezultatIgreRequest zahtjev) {
        List<Long> poslani = provjeriId(zahtjev.pronadjeniId());
        return pokusaji.evidentirajPotez(idPokusaja, zahtjev.idZahtjeva(), "rezultat-osmosmjerke",
                kanonski(poslani), kontekst -> {
                    osmosmjerke.prikazZaIgru(kontekst.idAktivnosti());
                    var sve = rijeci.findByIdAktivnostiOrderByIdAsc(kontekst.idAktivnosti());
                    Set<Long> dozvoljeni = sve.stream().map(SkrivenaRijec::getId).collect(Collectors.toSet());
                    if (dozvoljeni.isEmpty() || !dozvoljeni.containsAll(poslani)) {
                        throw new ApiException(BAD_REQUEST, "Riječi ne pripadaju ovoj osmosmjerci.");
                    }
                    long bodovi = (long) kontekst.maksimalniBodovi() * poslani.size() / dozvoljeni.size();
                    return new PokusajAktivnostiService.ProvjerenRezultat(
                            poslani.size() == dozvoljeni.size(), bodovi, true);
                });
    }

    private List<Long> provjeriId(List<Long> ids) {
        if (ids == null || ids.stream().anyMatch(id -> id == null || id <= 0)
                || new HashSet<>(ids).size() != ids.size()) {
            throw new ApiException(BAD_REQUEST, "Identifikatori moraju biti različiti pozitivni brojevi.");
        }
        return ids.stream().sorted().toList();
    }

    private String kanonski(List<Long> ids) {
        return ids.stream().map(String::valueOf).collect(Collectors.joining(","));
    }
}
