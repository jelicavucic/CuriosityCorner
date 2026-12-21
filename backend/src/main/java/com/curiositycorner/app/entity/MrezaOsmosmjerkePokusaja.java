package com.curiositycorner.app.entity;

import jakarta.persistence.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import java.util.List;

@Entity
@Table(name = "mreza_osmosmjerke_pokusaja")
public class MrezaOsmosmjerkePokusaja {
    @Id @Column(name = "IdPokusajaAktivnosti")
    private Long idPokusajaAktivnosti;
    @JdbcTypeCode(SqlTypes.JSON) @Column(name = "Mreza", nullable = false)
    private List<List<String>> mreza;
    protected MrezaOsmosmjerkePokusaja() { }
    public MrezaOsmosmjerkePokusaja(long id, List<List<String>> mreza) { this.idPokusajaAktivnosti = id; this.mreza = mreza; }
    public List<List<String>> getMreza() { return mreza; }
}
