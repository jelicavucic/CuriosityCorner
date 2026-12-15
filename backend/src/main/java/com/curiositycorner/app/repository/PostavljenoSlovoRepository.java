package com.curiositycorner.app.repository;

import com.curiositycorner.app.entity.PostavljenoSlovo;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface PostavljenoSlovoRepository extends JpaRepository<PostavljenoSlovo, Long> {
    List<PostavljenoSlovo> findByIdPokusajaAktivnostiOrderByRedniBrojPotezaAsc(long idPokusajaAktivnosti);
}
