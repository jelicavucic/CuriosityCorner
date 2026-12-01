package com.curiositycorner.app.service;

import com.curiositycorner.app.dto.pokusaj.*;
import com.curiositycorner.app.exception.ApiException;
import com.curiositycorner.app.repository.PitanjeRepository;
import com.curiositycorner.app.repository.PonudjeniOdgovorRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import static org.springframework.http.HttpStatus.*;

@Service
public class IgraPitanjaService {
    private final PokusajAktivnostiService pokusaji;
    private final PitanjeRepository pitanja;
    private final PonudjeniOdgovorRepository odgovori;

    public IgraPitanjaService(PokusajAktivnostiService pokusaji, PitanjeRepository pitanja,
                              PonudjeniOdgovorRepository odgovori) {
        this.pokusaji = pokusaji;
        this.pitanja = pitanja;
        this.odgovori = odgovori;
    }

    @Transactional(readOnly = true)
    public PitanjeZaIgranjeResponse dohvati(long id) {
        long idAktivnosti = pokusaji.dohvati(id).idAktivnosti();
        var pitanje = pitanja.findById(idAktivnosti)
                .orElseThrow(() -> new ApiException(NOT_FOUND, "Pitanje nije pronađeno."));
        var opcije = odgovori.findByIdAktivnostiOrderByRedniBrojAsc(idAktivnosti).stream()
                .map(o -> new PitanjeZaIgranjeResponse.Odgovor(o.getId(), o.getIdSadrzaja())).toList();
        return new PitanjeZaIgranjeResponse(pitanje.getIdSadrzaja(), opcije);
    }

    public PotezResponse odgovori(long id, OdgovorRequest zahtjev) {
        return pokusaji.evidentirajPotez(id, zahtjev.idZahtjeva(), "odgovori",
                zahtjev.idIzabranogOdgovora().toString(), kontekst -> {
                    var odgovor = odgovori.findByIdAktivnostiOrderByRedniBrojAsc(kontekst.idAktivnosti()).stream()
                            .filter(o -> o.getId().equals(zahtjev.idIzabranogOdgovora())).findFirst()
                            .orElseThrow(() -> new ApiException(BAD_REQUEST, "Odgovor ne pripada pitanju."));
                    boolean tacan = odgovor.isTacan();
                    return new PokusajAktivnostiService.ProvjerenRezultat(
                            tacan, tacan ? kontekst.maksimalniBodovi() : 0, true);
                });
    }
}
