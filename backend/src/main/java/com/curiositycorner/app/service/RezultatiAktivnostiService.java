package com.curiositycorner.app.service;

import com.curiositycorner.app.dto.pokusaj.RezultatAktivnostiResponse;
import com.curiositycorner.app.entity.PokusajIgre;
import com.curiositycorner.app.entity.PotezAktivnosti;
import com.curiositycorner.app.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;

@Service
@Transactional(readOnly = true)
public class RezultatiAktivnostiService {
    private static final Set<String> VRSTE_POTEZA = Set.of("osmosmjerka-putanja", "memorija-par", "odgovori", "spajanje-par", "razvrstavanje-stavka");
    private final PristupIgraca pristup;
    private final PokusajIgreRepository igre;
    private final PokusajAktivnostiRepository pokusaji;
    private final AktivnostRepository aktivnosti;
    private final PotezAktivnostiRepository potezi;
    private final OdabraneAktivnostiRepository odabrane;
    private final SkrivenaRijecRepository rijeci;
    private final MrezaOsmosmjerkePokusajaRepository mreze;
    private final OsmosmjerkaPokusajService osmosmjerke;

    public RezultatiAktivnostiService(PristupIgraca pristup, PokusajIgreRepository igre,
            PokusajAktivnostiRepository pokusaji, AktivnostRepository aktivnosti,
            PotezAktivnostiRepository potezi, OdabraneAktivnostiRepository odabrane,
            SkrivenaRijecRepository rijeci, MrezaOsmosmjerkePokusajaRepository mreze,
            OsmosmjerkaPokusajService osmosmjerke) {
        this.pristup = pristup; this.igre = igre; this.pokusaji = pokusaji; this.aktivnosti = aktivnosti;
        this.potezi = potezi; this.odabrane = odabrane; this.rijeci = rijeci; this.mreze = mreze; this.osmosmjerke = osmosmjerke;
    }

    public List<RezultatAktivnostiResponse> dohvati(long idIgraca) {
        pristup.provjeri(idIgraca);
        var rezultati = new ArrayList<RezultatAktivnostiResponse>();
        for (var igra : igre.findByIdIgracaOrderByVrijemePocetkaDescIdDesc(idIgraca)) {
            var izbor = odabrane.dohvati(igra.getId());
            for (var p : pokusaji.findByIdPokusajaIgreOrderByIdAsc(igra.getId())) {
                var aktivnost = aktivnosti.findById(p.getIdAktivnosti()).orElse(null);
                if (aktivnost == null) continue;
                var historija = potezi.findByIdPokusajaAktivnostiOrderByIdAsc(p.getId()).stream()
                        .map(PotezAktivnosti::odgovor).toList();
                var stvarniPotezi = historija.stream().filter(x -> VRSTE_POTEZA.contains(x.vrsta())).toList();
                Integer maksimum = izbor.stream().filter(a -> a.idAktivnosti() == p.getIdAktivnosti())
                        .map(OdabraneAktivnostiRepository.Odabrana::maksimalniBodovi).findFirst().orElse(null);
                Long trajanje = p.getVrijemeZavrsetka() == null ? null : Math.max(0, Duration.between(p.getVrijemePocetka(), p.getVrijemeZavrsetka()).getSeconds());
                String status = p.getVrijemeZavrsetka() != null ? "ZAVRSEN" : igra.getStatus() == PokusajIgre.Status.U_TOKU ? "U_TOKU" : "PREKINUT";
                RezultatAktivnostiResponse.OsmosmjerkaStatistika detalji = null;
                if ("osmosmjerka".equalsIgnoreCase(aktivnost.getTip().getOznaka())) {
                    var sve = rijeci.findByIdAktivnostiOrderByIdAsc(p.getIdAktivnosti());
                    var mreza = mreze.findById(p.getId()).orElse(null);
                    Integer nadjeno = mreza == null ? null : osmosmjerke.pronadjene(mreza.getMreza(), sve, historija).size();
                    Long doSvih = nadjeno != null && !sve.isEmpty() && nadjeno == sve.size() ? trajanje : null;
                    detalji = new RezultatAktivnostiResponse.OsmosmjerkaStatistika(nadjeno, sve.size(), doSvih);
                }
                rezultati.add(new RezultatAktivnostiResponse(igra.getId(), igra.getIdIgrice(), igra.getIdNivoa(), p.getId(),
                        p.getIdAktivnosti(), aktivnost.getTip().getOznaka(), igra.getStatus().name(), status,
                        p.getVrijemePocetka(), p.getVrijemeZavrsetka(), trajanje, p.getOsvojeniBodovi(), maksimum,
                        stvarniPotezi.size(), stvarniPotezi.stream().filter(x -> !x.tacno()).count(), detalji));
            }
        }
        return List.copyOf(rezultati);
    }
}
