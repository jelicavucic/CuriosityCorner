package com.curiositycorner.app.repository;

import com.curiositycorner.app.entity.*;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface PotezAktivnostiRepository extends JpaRepository<PotezAktivnosti, Long> {
    Optional<PotezAktivnosti> findByIdPokusajaAktivnostiAndIdZahtjeva(long idPokusajaAktivnosti, String idZahtjeva);

    List<PotezAktivnosti> findByIdPokusajaAktivnostiOrderByIdAsc(long idPokusajaAktivnosti);
}
