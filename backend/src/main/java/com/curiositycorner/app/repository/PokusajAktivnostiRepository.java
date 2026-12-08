package com.curiositycorner.app.repository;

import com.curiositycorner.app.entity.*;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;
import java.util.Optional;

public interface PokusajAktivnostiRepository extends JpaRepository<PokusajAktivnosti, Long> {
    @Query(value = """
            SELECT MIN(TIMESTAMPDIFF(MICROSECOND, pa.VrijemePocetka, pa.VrijemeZavrsetka))
            FROM pokusaj_aktivnosti pa
            JOIN pokusaj_igre pi ON pi.IdPokusajaIgre = pa.IdPokusajaIgre
            JOIN memorija m ON m.IdAktivnosti = pa.IdAktivnosti
            WHERE pi.IdIgraca = :igrac AND pa.IdAktivnosti = :aktivnost
              AND pa.JeTacno = 1 AND pa.VrijemeZavrsetka IS NOT NULL
              AND pa.VrijemeZavrsetka >= pa.VrijemePocetka
            """, nativeQuery = true)
    Long najkraceVrijemeMemorijeMikrosekunde(@Param("igrac") long igrac, @Param("aktivnost") long aktivnost);

    List<PokusajAktivnosti> findByIdPokusajaIgreOrderByIdAsc(long idPokusajaIgre);

    Optional<PokusajAktivnosti> findFirstByIdPokusajaIgreAndIdAktivnostiOrderByRedniBrojPokusajaDesc(
            long idPokusajaIgre, long idAktivnosti);
}
