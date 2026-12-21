package com.curiositycorner.app.service;

import com.curiositycorner.app.dto.pokusaj.NapredakResponse;
import com.curiositycorner.app.dto.pokusaj.PokusajIgreResponse;
import com.curiositycorner.app.entity.PokusajIgre.Status;
import com.curiositycorner.app.repository.PokusajIgreRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.List;
import java.util.LinkedHashMap;

@Service
@Transactional(readOnly = true)
public class NapredakIgracaService {
    private final PokusajIgreRepository igre;
    private final PristupIgraca pristup;

    public NapredakIgracaService(PokusajIgreRepository igre, PristupIgraca pristup) {
        this.igre = igre;
        this.pristup = pristup;
    }

    public List<PokusajIgreResponse> historija(long idIgraca) {
        pristup.provjeri(idIgraca);
        return igre.findByIdIgracaOrderByVrijemePocetkaDescIdDesc(idIgraca).stream()
                .map(p -> PokusajIgreService.sazetak(p, List.of())).toList();
    }

    public NapredakResponse napredak(long idIgraca) {
        pristup.provjeri(idIgraca);
        var najbolji = new LinkedHashMap<Long, NapredakResponse.Nivo>();
        var zavrseni = new java.util.HashSet<Long>();
        for (var igra : igre.findByIdIgracaAndStatusInOrderByIdNivoa(idIgraca, List.of(Status.ZAVRSEN, Status.PREKINUT, Status.U_TOKU))) {
            if (igra.getStatus() == Status.ZAVRSEN) zavrseni.add(igra.getIdNivoa());
            var nivo = new NapredakResponse.Nivo(igra.getIdIgrice(), igra.getIdNivoa(), igra.getOsvojeniBodovi());
            najbolji.merge(nivo.idNivoa(), nivo, (a, b) -> a.najboljiBodovi() >= b.najboljiBodovi() ? a : b);
        }
        var nivoi = List.copyOf(najbolji.values());
        return new NapredakResponse(idIgraca, zavrseni.size(),
                nivoi.stream().mapToLong(NapredakResponse.Nivo::najboljiBodovi).sum(), nivoi);
    }
}
