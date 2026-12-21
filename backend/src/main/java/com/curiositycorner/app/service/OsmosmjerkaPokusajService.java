package com.curiositycorner.app.service;

import com.curiositycorner.app.dto.pokusaj.PotezResponse;
import com.curiositycorner.app.entity.MrezaOsmosmjerkePokusaja;
import com.curiositycorner.app.entity.PokusajIgre;
import com.curiositycorner.app.entity.SkrivenaRijec;
import com.curiositycorner.app.exception.ApiException;
import com.curiositycorner.app.repository.MrezaOsmosmjerkePokusajaRepository;
import com.curiositycorner.app.repository.PokusajIgreRepository;
import com.curiositycorner.app.repository.SkrivenaRijecRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.*;
import static org.springframework.http.HttpStatus.*;

@Service
public class OsmosmjerkaPokusajService {
    private static final String VRSTA = "osmosmjerka-putanja";
    private final PokusajAktivnostiService pokusaji;
    private final PokusajIgreRepository igre;
    private final PristupIgraca pristup;
    private final OsmosmjerkaService konfiguracije;
    private final SkrivenaRijecRepository rijeci;
    private final MrezaOsmosmjerkePokusajaRepository mreze;

    public OsmosmjerkaPokusajService(PokusajAktivnostiService pokusaji, PokusajIgreRepository igre,
            PristupIgraca pristup, OsmosmjerkaService konfiguracije, SkrivenaRijecRepository rijeci,
            MrezaOsmosmjerkePokusajaRepository mreze) {
        this.pokusaji = pokusaji; this.igre = igre; this.pristup = pristup;
        this.konfiguracije = konfiguracije; this.rijeci = rijeci; this.mreze = mreze;
    }

    public record Rijec(long id, String tekst) { }
    public record Prikaz(List<List<String>> mreza, List<Rijec> rijeci, List<Long> pronadjeneId, long osvojeniBodovi) { }

    @Transactional
    public Prikaz dohvati(long idPokusaja) {
        var igra = igre.zakljucajZaAktivnost(idPokusaja).orElseThrow(() -> new ApiException(NOT_FOUND, "Pokušaj nije pronađen."));
        pristup.provjeri(igra.getIdIgraca());
        var pokusaj = pokusaji.dohvati(idPokusaja);
        var konfiguracija = konfiguracije.prikazZaIgru(pokusaj.idAktivnosti());
        var sve = rijeci.findByIdAktivnostiOrderByIdAsc(pokusaj.idAktivnosti());
        if (sve.isEmpty() || sve.stream().map(r -> ProvjeraMreze.normalizuj(r.getRijec())).distinct().count() != sve.size()) {
            throw new ApiException(CONFLICT, "Osmosmjerka mora imati različite riječi.");
        }
        var mreza = mreze.findById(idPokusaja).orElseGet(() -> {
            if (igra.getStatus() != PokusajIgre.Status.U_TOKU || pokusaj.status() != PokusajIgre.Status.U_TOKU)
                throw new ApiException(CONFLICT, "Pokušaj je završen ili prekinut.");
            var izvor = konfiguracija.mreza();
            var nova = GeneratorMreze.napravi(izvor.size(), izvor.getFirst().size(), konfiguracija.rijeci(), new Random())
                    .orElseThrow(() -> new ApiException(CONFLICT, "Ne možemo napraviti mrežu za zadane riječi."));
            return mreze.save(new MrezaOsmosmjerkePokusaja(idPokusaja, nova));
        }).getMreza();
        return new Prikaz(mreza, sve.stream().map(r -> new Rijec(r.getId(), r.getRijec())).toList(),
                pronadjene(mreza, sve, pokusaj.potezi()).stream().sorted().toList(), pokusaj.osvojeniBodovi());
    }

    public PotezResponse odigraj(long id, UUID idZahtjeva, int pr, int pk, int kr, int kk) {
        String sadrzaj = pr + ":" + pk + ":" + kr + ":" + kk;
        return pokusaji.evidentirajPotez(id, idZahtjeva, VRSTA, sadrzaj, kontekst -> {
            var mreza = mreze.findById(id).orElseThrow(() -> new ApiException(CONFLICT, "Prvo učitaj mrežu pokušaja."));
            var sve = rijeci.findByIdAktivnostiOrderByIdAsc(kontekst.idAktivnosti());
            if (sve.isEmpty()) throw new ApiException(CONFLICT, "Osmosmjerka nema riječi.");
            var dosadasnje = pronadjene(mreza.getMreza(), sve, kontekst.prethodniPotezi());
            var pronadjena = pronadji(mreza.getMreza(), sve, new ProvjeraMreze.Putanja(pr, pk, kr, kk));
            if (pronadjena.isEmpty() || dosadasnje.contains(pronadjena.get()))
                return new PokusajAktivnostiService.ProvjerenRezultat(pronadjena.isPresent(), 0, false);
            long prije = (long) kontekst.maksimalniBodovi() * dosadasnje.size() / sve.size();
            long poslije = (long) kontekst.maksimalniBodovi() * (dosadasnje.size() + 1) / sve.size();
            return new PokusajAktivnostiService.ProvjerenRezultat(true, poslije - prije, dosadasnje.size() + 1 == sve.size());
        });
    }

    public PotezResponse zavrsiDjelimicno(long id, UUID idZahtjeva) {
        return pokusaji.evidentirajPotez(id, idZahtjeva, "osmosmjerka-zavrsetak", "djelimicno", kontekst -> {
            mreze.findById(id).orElseThrow(() -> new ApiException(CONFLICT, "Prvo učitaj mrežu pokušaja."));
            if (rijeci.findByIdAktivnostiOrderByIdAsc(kontekst.idAktivnosti()).isEmpty())
                throw new ApiException(CONFLICT, "Osmosmjerka nema riječi.");
            return new PokusajAktivnostiService.ProvjerenRezultat(false, 0, true);
        });
    }

    Set<Long> pronadjene(List<List<String>> mreza, List<SkrivenaRijec> sve, List<PotezResponse> potezi) {
        var ids = new HashSet<Long>();
        for (var potez : potezi) {
            if (!VRSTA.equals(potez.vrsta()) || !potez.tacno()) continue;
            String[] dijelovi = potez.sadrzaj().split(":");
            if (dijelovi.length != 4) continue;
            try {
                pronadji(mreza, sve, new ProvjeraMreze.Putanja(Integer.parseInt(dijelovi[0]), Integer.parseInt(dijelovi[1]),
                        Integer.parseInt(dijelovi[2]), Integer.parseInt(dijelovi[3]))).ifPresent(ids::add);
            } catch (NumberFormatException ignored) { }
        }
        return ids;
    }

    private Optional<Long> pronadji(List<List<String>> mreza, List<SkrivenaRijec> sve, ProvjeraMreze.Putanja p) {
        var naprijed = ProvjeraMreze.procitaj(mreza, p);
        var nazad = ProvjeraMreze.procitaj(mreza, new ProvjeraMreze.Putanja(p.krajnjiRed(), p.krajnjaKolona(), p.pocetniRed(), p.pocetnaKolona()));
        return sve.stream().filter(r -> naprijed.filter(ProvjeraMreze.normalizuj(r.getRijec())::equals).isPresent()
                || nazad.filter(ProvjeraMreze.normalizuj(r.getRijec())::equals).isPresent()).map(SkrivenaRijec::getId).findFirst();
    }
}
