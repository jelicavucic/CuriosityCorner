package com.curiositycorner.app.repository;

import com.curiositycorner.app.entity.*;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface PokusajIgreRepository extends JpaRepository<PokusajIgre, Long> {
    List<PokusajIgre> findByIdIgracaOrderByVrijemePocetkaDescIdDesc(long idIgraca);

    List<PokusajIgre> findByIdIgracaAndStatusOrderByIdNivoa(long idIgraca, PokusajIgre.Status status);
    List<PokusajIgre> findByIdIgracaAndStatusInOrderByIdNivoa(long idIgraca, List<PokusajIgre.Status> statusi);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select p from PokusajIgre p where p.idIgraca = :igrac and p.idNivoa = :nivo and p.status = :status")
    List<PokusajIgre> otvoreniZaNivo(@Param("igrac") long igrac, @Param("nivo") long nivo,
                                    @Param("status") PokusajIgre.Status status);

    @Query(value = "SELECT COUNT(*) FROM igrac WHERE IdIgraca = :igrac AND korisnik_idKorisnika = :korisnik",
            nativeQuery = true)
    int brojDostupnihProfila(@Param("igrac") long igrac, @Param("korisnik") long korisnik);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select p from PokusajIgre p where p.id = :id")
    Optional<PokusajIgre> zakljucaj(@Param("id") long id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
            select p from PokusajIgre p where p.id =
                (select a.idPokusajaIgre from PokusajAktivnosti a where a.id = :id)
            """)
    Optional<PokusajIgre> zakljucajZaAktivnost(@Param("id") long id);
}
