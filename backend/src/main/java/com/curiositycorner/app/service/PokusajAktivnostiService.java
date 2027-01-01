package com.curiositycorner.app.service;

import com.curiositycorner.app.dto.pokusaj.*;
import com.curiositycorner.app.entity.*;
import com.curiositycorner.app.entity.PokusajIgre.Status;
import com.curiositycorner.app.exception.ApiException;
import com.curiositycorner.app.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import java.util.List;
import java.util.UUID;
import java.util.function.Function;

import static com.curiositycorner.app.service.PokusajIgreService.*;
import static org.springframework.http.HttpStatus.*;

@Service
@Transactional(readOnly = true)
public class PokusajAktivnostiService {
    private final PokusajIgreRepository igre;
    private final PokusajAktivnostiRepository pokusaji;
    private final PotezAktivnostiRepository potezi;
    private final AktivnostRepository aktivnosti;
    private final PristupIgraca pristup;
    private final OdabraneAktivnostiRepository odabrane;

    public PokusajAktivnostiService(PokusajIgreRepository igre, PokusajAktivnostiRepository pokusaji,
                                    PotezAktivnostiRepository potezi, AktivnostRepository aktivnosti,
                                    PristupIgraca pristup, OdabraneAktivnostiRepository odabrane) {
        this.igre = igre;
        this.pokusaji = pokusaji;
        this.potezi = potezi;
        this.aktivnosti = aktivnosti;
        this.pristup = pristup;
        this.odabrane = odabrane;
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public PokusajAktivnostiResponse zapocni(long idIgre, long idAktivnosti) {
        var igra = igre.zakljucaj(idIgre).orElseThrow(PokusajIgreService::nijePronadjen);
        pristup.provjeri(igra.getIdIgraca());
        provjeriOtvoren(igra);
        var aktivnost = aktivnosti.pronadjiZaIzmjenu(idAktivnosti)
                .orElseThrow(() -> new ApiException(NOT_FOUND, "Aktivnost nije pronađena."));
        provjeriNivo(igra, aktivnost);
        var izbor = odabrane.dohvati(idIgre);
        if (!izbor.isEmpty() && izbor.stream().noneMatch(a -> a.idAktivnosti() == idAktivnosti)) {
            throw new ApiException(BAD_REQUEST, "Aktivnost nije odabrana za ovaj pokušaj.");
        }

        var prethodni = pokusaji.findFirstByIdPokusajaIgreAndIdAktivnostiOrderByRedniBrojPokusajaDesc(
                idIgre, idAktivnosti).orElse(null);
        if (prethodni != null && prethodni.getVrijemeZavrsetka() == null) return odgovor(igra, prethodni);

        int redniBroj = prethodni == null ? 1 : prethodni.getRedniBrojPokusaja() + 1;
        return odgovor(igra, pokusaji.save(new PokusajAktivnosti(idIgre, idAktivnosti, redniBroj, sada())));
    }

    public PokusajAktivnostiResponse dohvati(long id) {
        var pokusaj = pokusaji.findById(id).orElseThrow(PokusajIgreService::nijePronadjen);
        var igra = igre.findById(pokusaj.getIdPokusajaIgre()).orElseThrow(PokusajIgreService::nijePronadjen);
        pristup.provjeri(igra.getIdIgraca());
        return odgovor(igra, pokusaj);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public PokusajAktivnostiResponse preskoci(long id) {
        var igra = igre.zakljucajZaAktivnost(id).orElseThrow(PokusajIgreService::nijePronadjen);
        pristup.provjeri(igra.getIdIgraca());
        provjeriOtvoren(igra);
        var pokusaj = pokusaji.findById(id).orElseThrow(PokusajIgreService::nijePronadjen);
        if (pokusaj.getVrijemeZavrsetka() == null) {
            pokusaj.upisiRezultat(pokusaj.getOsvojeniBodovi(), false, sada());
            igra.evidentirajBodove(PokusajIgreService.bodovi(igra,
                    pokusaji.findByIdPokusajaIgreOrderByIdAsc(igra.getId())));
        }
        return odgovor(igra, pokusaj);
    }

    public record ProvjerenRezultat(boolean tacno, long bodovi, boolean zavrsena) { }

    public record KontekstPoteza(long idPokusajaAktivnosti, long idAktivnosti, int maksimalniBodovi,
                                 List<PotezResponse> prethodniPotezi) { }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public PotezResponse evidentirajPotez(long id, UUID idZahtjeva, String vrsta, String sadrzaj,
                                         Function<KontekstPoteza, ProvjerenRezultat> provjera) {
        // Parent lock serializes moves, activity starts and level closure.
        var igra = igre.zakljucajZaAktivnost(id).orElseThrow(PokusajIgreService::nijePronadjen);
        pristup.provjeri(igra.getIdIgraca());
        var pokusaj = pokusaji.findById(id).orElseThrow(PokusajIgreService::nijePronadjen);

        String kljuc = idZahtjeva.toString();
        var sacuvani = potezi.findByIdPokusajaAktivnostiAndIdZahtjeva(id, kljuc);
        if (sacuvani.isPresent()) {
            var odgovor = sacuvani.get().odgovor();
            if (!odgovor.vrsta().equals(vrsta) || !odgovor.sadrzaj().equals(sadrzaj)) {
                throw new ApiException(CONFLICT, "ID zahtjeva je već upotrijebljen za drugi potez.");
            }
            return odgovor;
        }

        provjeriOtvoren(igra);
        if (pokusaj.getVrijemeZavrsetka() != null) throw new ApiException(CONFLICT, "Aktivnost je završena.");
        var aktivnost = aktivnosti.pronadjiZaIzmjenu(pokusaj.getIdAktivnosti())
                .orElseThrow(PokusajIgreService::nijePronadjen);
        provjeriNivo(igra, aktivnost);
        var izbor = odabrane.dohvati(igra.getId());
        if (!izbor.isEmpty() && ("rezultat-osmosmjerke".equals(vrsta) || "rezultat-memorije".equals(vrsta))) {
            throw new ApiException(CONFLICT, "Za ovaj pokušaj šaljite pojedinačne poteze aktivnosti.");
        }
        int maksimum = izbor.stream().filter(a -> a.idAktivnosti() == aktivnost.getId())
                .mapToInt(OdabraneAktivnostiRepository.Odabrana::maksimalniBodovi)
                .findFirst().orElse(aktivnost.getBrojBodova());
        var rezultat = provjera.apply(new KontekstPoteza(id, aktivnost.getId(), maksimum, historija(id)));

        if (rezultat.bodovi() < 0 || rezultat.bodovi() > maksimum - pokusaj.getOsvojeniBodovi()) {
            throw new ApiException(CONFLICT, "Bodovi prelaze dozvoljeni raspon aktivnosti.");
        }
        long bodoviAktivnosti = pokusaj.getOsvojeniBodovi() + rezultat.bodovi();
        pokusaj.upisiRezultat(bodoviAktivnosti, rezultat.tacno(), rezultat.zavrsena() ? sada() : null);
        var odgovor = new PotezResponse(kljuc, vrsta, sadrzaj, rezultat.tacno(),
                rezultat.bodovi(), bodoviAktivnosti, rezultat.zavrsena());
        potezi.save(new PotezAktivnosti(id, odgovor));
        igra.evidentirajBodove(bodovi(igra, pokusaji.findByIdPokusajaIgreOrderByIdAsc(igra.getId())));
        return odgovor;
    }

    PokusajAktivnostiResponse odgovor(PokusajIgre igra, PokusajAktivnosti p) {
        Status status = Status.U_TOKU;
        if (p.getVrijemeZavrsetka() != null) {
            status = Status.ZAVRSEN;
        } else if (igra.getStatus() != Status.U_TOKU) {
            status = Status.PREKINUT;
        }
        return new PokusajAktivnostiResponse(p.getId(), p.getIdPokusajaIgre(), p.getIdAktivnosti(),
                p.getRedniBrojPokusaja(), status, p.getVrijemePocetka(), p.getVrijemeZavrsetka(),
                p.getTacno(), p.getOsvojeniBodovi(), historija(p.getId()));
    }

    private List<PotezResponse> historija(long id) {
        return potezi.findByIdPokusajaAktivnostiOrderByIdAsc(id).stream().map(PotezAktivnosti::odgovor).toList();
    }

    private void provjeriNivo(PokusajIgre igra, Aktivnost aktivnost) {
        if (aktivnost.getNivo().getId() != igra.getIdNivoa()) {
            throw new ApiException(BAD_REQUEST, "Aktivnost ne pripada nivou ovog pokušaja.");
        }
    }
}
