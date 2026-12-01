package com.curiositycorner.app.service;

import com.curiositycorner.app.dto.pokusaj.*;
import com.curiositycorner.app.entity.*;
import com.curiositycorner.app.entity.PokusajIgre.Status;
import com.curiositycorner.app.exception.ApiException;
import com.curiositycorner.app.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.*;

import static org.springframework.http.HttpStatus.*;

@Service
@Transactional(readOnly = true)
public class PokusajIgreService {
    private final PokusajIgreRepository igre;
    private final PokusajAktivnostiRepository pokusaji;
    private final AktivnostRepository aktivnosti;
    private final NivoRepository nivoi;
    private final PristupIgraca pristup;
    private final PokusajAktivnostiService pokusajAktivnosti;

    public PokusajIgreService(PokusajIgreRepository igre, PokusajAktivnostiRepository pokusaji,
                              AktivnostRepository aktivnosti, NivoRepository nivoi,
                              PristupIgraca pristup, PokusajAktivnostiService pokusajAktivnosti) {
        this.igre = igre;
        this.pokusaji = pokusaji;
        this.aktivnosti = aktivnosti;
        this.nivoi = nivoi;
        this.pristup = pristup;
        this.pokusajAktivnosti = pokusajAktivnosti;
    }

    @Transactional
    public PokusajIgreResponse zapocni(PocetakIgreRequest zahtjev) {
        pristup.provjeri(zahtjev.idIgraca());
        var nivo = nivoi.findById(zahtjev.idNivoa())
                .orElseThrow(() -> new ApiException(NOT_FOUND, "Nivo nije pronađen."));
        if (!nivo.getIgrica().getId().equals(zahtjev.idIgrice())) {
            throw new ApiException(BAD_REQUEST, "Nivo ne pripada igrici.");
        }
        if (!"AKTIVNA".equals(nivo.getIgrica().getStatus())) {
            throw new ApiException(CONFLICT, "Igrica nije aktivna.");
        }
        var zadaci = aktivnosti.findByNivoIdOrderByRedniBrojAsc(nivo.getId());
        if (zadaci.isEmpty()) throw new ApiException(CONFLICT, "Nivo nema aktivnosti.");
        long maksimum = zadaci.stream().mapToLong(Aktivnost::getBrojBodova).sum();
        if (maksimum > 0xffff_ffffL) throw new ApiException(CONFLICT, "Nivo ima previše bodova.");
        var igra = igre.save(new PokusajIgre(zahtjev.idIgraca(), zahtjev.idIgrice(),
                nivo.getId(), maksimum, sada()));
        return sazetak(igra, List.of());
    }

    public PokusajIgreResponse dohvati(long id) {
        var igra = igre.findById(id).orElseThrow(PokusajIgreService::nijePronadjen);
        pristup.provjeri(igra.getIdIgraca());
        return odgovor(igra);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public PokusajIgreResponse zavrsi(long id) {
        return zatvori(id, Status.ZAVRSEN);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public PokusajIgreResponse prekini(long id) {
        return zatvori(id, Status.PREKINUT);
    }

    private PokusajIgreResponse zatvori(long id, Status status) {
        var igra = igre.zakljucaj(id).orElseThrow(PokusajIgreService::nijePronadjen);
        pristup.provjeri(igra.getIdIgraca());
        if (igra.getStatus() == status) return odgovor(igra);
        provjeriOtvoren(igra);

        var zapoceti = pokusaji.findByIdPokusajaIgreOrderByIdAsc(id);
        if (status == Status.ZAVRSEN) {
            var zavrseni = new HashSet<Long>();
            zapoceti.stream().filter(p -> p.getVrijemeZavrsetka() != null)
                    .forEach(p -> zavrseni.add(p.getIdAktivnosti()));
            var zadaci = aktivnosti.findByNivoIdOrderByRedniBrojAsc(igra.getIdNivoa());
            if (zadaci.isEmpty() || zadaci.stream().anyMatch(a -> !zavrseni.contains(a.getId()))) {
                throw new ApiException(CONFLICT, "Završite sve aktivnosti nivoa.");
            }
        }
        igra.evidentirajBodove(bodovi(igra, zapoceti));
        igra.zatvori(status, sada());
        return odgovor(igra);
    }

    private PokusajIgreResponse odgovor(PokusajIgre igra) {
        var lista = pokusaji.findByIdPokusajaIgreOrderByIdAsc(igra.getId()).stream()
                .map(p -> pokusajAktivnosti.odgovor(igra, p)).toList();
        return sazetak(igra, lista);
    }

    static PokusajIgreResponse sazetak(PokusajIgre igra, List<PokusajAktivnostiResponse> lista) {
        return new PokusajIgreResponse(igra.getId(), igra.getIdIgraca(), igra.getIdIgrice(), igra.getIdNivoa(),
                igra.getStatus(), igra.getVrijemePocetka(), igra.getVrijemeZavrsetka(),
                igra.getOsvojeniBodovi(), igra.getMaksimalniBodovi(), lista);
    }

    static long bodovi(PokusajIgre igra, List<PokusajAktivnosti> pokusaji) {
        var najbolji = new HashMap<Long, Long>();
        pokusaji.forEach(p -> najbolji.merge(p.getIdAktivnosti(), p.getOsvojeniBodovi(), Math::max));
        return Math.min(igra.getMaksimalniBodovi(), najbolji.values().stream().mapToLong(Long::longValue).sum());
    }

    static void provjeriOtvoren(PokusajIgre igra) {
        if (igra.getStatus() != Status.U_TOKU) {
            throw new ApiException(CONFLICT, "Pokušaj igre je zatvoren.");
        }
    }

    static ApiException nijePronadjen() {
        return new ApiException(NOT_FOUND, "Pokušaj nije pronađen.");
    }

    static LocalDateTime sada() {
        return LocalDateTime.now().truncatedTo(ChronoUnit.MILLIS);
    }
}
