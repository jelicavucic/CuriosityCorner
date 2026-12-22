package com.curiositycorner.app.service;

import com.curiositycorner.app.dto.bajka.*;
import com.curiositycorner.app.dto.pokusaj.PotezResponse;
import com.curiositycorner.app.entity.PregledBajke;
import com.curiositycorner.app.exception.ApiException;
import com.curiositycorner.app.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import static com.curiositycorner.app.service.PokusajIgreService.provjeriOtvoren;
import static org.springframework.http.HttpStatus.*;

@Service
public class IgraBajkeService {
    static final String VRSTA_ZAVRSETKA = "zavrsetak-bajke";

    private final PokusajAktivnostiService pokusaji;
    private final PokusajIgreRepository igre;
    private final PokusajAktivnostiRepository pokusajiRepo;
    private final BajkaRepository bajke;
    private final PregledBajkeRepository pregledi;
    private final PristupIgraca pristup;
    private final AktivnostRepository aktivnosti;

    public IgraBajkeService(PokusajAktivnostiService pokusaji, PokusajIgreRepository igre,
                            PokusajAktivnostiRepository pokusajiRepo, BajkaRepository bajke,
                            PregledBajkeRepository pregledi, PristupIgraca pristup,
                            AktivnostRepository aktivnosti) {
        this.pokusaji = pokusaji;
        this.igre = igre;
        this.pokusajiRepo = pokusajiRepo;
        this.bajke = bajke;
        this.pregledi = pregledi;
        this.pristup = pristup;
        this.aktivnosti = aktivnosti;
    }

    @Transactional(readOnly = true)
    public BajkaZaIgranjeResponse dohvati(long id) {
        long idAktivnosti = pokusaji.dohvati(id).idAktivnosti(); // provjerava vlasnika profila
        var bajka = bajke.findById(idAktivnosti)
                .orElseThrow(() -> new ApiException(NOT_FOUND, "Bajka nije pronađena."));
        var pregled = pregledi.findById(id).orElse(null);
        return new BajkaZaIgranjeResponse(bajka.getNaslov(), bajka.getTekst(), bajka.getPutanjaNaslovneSlike(),
                bajka.getPutanjaAudioZapisa(), pregled == null ? 0 : pregled.getPosljednjaPozicijaSekunde(),
                pregled == null ? 0 : pregled.getPosljednjiZnak(), maksimalniBodovi(idAktivnosti),
                pregled != null && pregled.isZavrseno());
    }

    private long maksimalniBodovi(long idAktivnosti) {
        var aktivnost = aktivnosti.findById(idAktivnosti)
                .orElseThrow(() -> new ApiException(NOT_FOUND, "Aktivnost nije pronađena."));
        long bodovi = aktivnost.getBrojBodova();
        return bodovi;
    }

    /** Upisuje mjesto za nastavak (sekunde slušanja i/ili znak čitanja). Ponovljen zahtjev je bezopasan. */
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public PregledBajkeResponse spremiPoziciju(long id, PregledBajkeRequest zahtjev) {
        if (zahtjev.posljednjaPozicijaSekunde() == null && zahtjev.posljednjiZnak() == null) {
            throw new ApiException(BAD_REQUEST, "Pošalji posljednjaPozicijaSekunde ili posljednjiZnak.");
        }
        var igra = igre.zakljucajZaAktivnost(id).orElseThrow(PokusajIgreService::nijePronadjen);
        pristup.provjeri(igra.getIdIgraca());
        var pokusaj = pokusajiRepo.findById(id).orElseThrow(PokusajIgreService::nijePronadjen);
        provjeriOtvoren(igra);
        if (pokusaj.getVrijemeZavrsetka() != null) throw new ApiException(CONFLICT, "Aktivnost je završena.");
        bajke.findById(pokusaj.getIdAktivnosti())
                .orElseThrow(() -> new ApiException(BAD_REQUEST, "Aktivnost nije bajka."));

        var pregled = pregledi.findById(id).orElseGet(() -> new PregledBajke(id));
        if (zahtjev.posljednjaPozicijaSekunde() != null) pregled.postaviPoziciju(zahtjev.posljednjaPozicijaSekunde());
        if (zahtjev.posljednjiZnak() != null) pregled.postaviZnak(zahtjev.posljednjiZnak());
        pregledi.save(pregled);
        return new PregledBajkeResponse(pregled.getPosljednjaPozicijaSekunde(), pregled.getPosljednjiZnak());
    }

    /** Završetak donosi puni broj bodova aktivnosti (pravilo za potvrdu s timom). */
    public PotezResponse zavrsetak(long id, ZavrsetakBajkeRequest zahtjev) {
        return pokusaji.evidentirajPotez(id, zahtjev.idZahtjeva(), VRSTA_ZAVRSETKA, "zavrseno", kontekst -> {
            bajke.findById(kontekst.idAktivnosti())
                    .orElseThrow(() -> new ApiException(BAD_REQUEST, "Aktivnost nije bajka."));
            var pregled = pregledi.findById(id).orElseGet(() -> new PregledBajke(id));
            pregled.oznaciZavrsenim();
            pregledi.save(pregled);
            return new PokusajAktivnostiService.ProvjerenRezultat(true, kontekst.maksimalniBodovi(), true);
        });
    }
}
