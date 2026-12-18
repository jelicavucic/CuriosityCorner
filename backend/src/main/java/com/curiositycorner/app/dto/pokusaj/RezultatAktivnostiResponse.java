package com.curiositycorner.app.dto.pokusaj;

import java.time.LocalDateTime;

/** Protekla vremena nisu mjera aktivnog vremena: mogu uključivati pauze. */
public record RezultatAktivnostiResponse(
        long idPokusajaIgre, long idIgrice, long idNivoa, long idPokusajaAktivnosti,
        long idAktivnosti, String tipAktivnosti, String statusNivoa, String statusAktivnosti,
        LocalDateTime vrijemePocetka, LocalDateTime vrijemeZavrsetka,
        Long protekloSekundi, long osvojeniBodovi, Integer maksimalniBodovi,
        long brojPoteza, long brojNetacnihPoteza, OsmosmjerkaStatistika osmosmjerka) {

    public record OsmosmjerkaStatistika(Integer pronadjenoRijeci, int ukupnoRijeci,
                                       Long vrijemeDoSvihRijeciSekundi) { }
}
