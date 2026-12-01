package com.curiositycorner.app.repository;

import com.curiositycorner.app.entity.*;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface PokusajAktivnostiRepository extends JpaRepository<PokusajAktivnosti, Long> {
    List<PokusajAktivnosti> findByIdPokusajaIgreOrderByIdAsc(long idPokusajaIgre);

    Optional<PokusajAktivnosti> findFirstByIdPokusajaIgreAndIdAktivnostiOrderByRedniBrojPokusajaDesc(
            long idPokusajaIgre, long idAktivnosti);
}
