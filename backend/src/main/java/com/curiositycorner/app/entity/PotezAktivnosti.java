package com.curiositycorner.app.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

import com.curiositycorner.app.dto.pokusaj.PotezResponse;

@Entity
@Table(name = "potez_aktivnosti")
public class PotezAktivnosti {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "IdPoteza")
    private Long id;
    @Column(name = "IdPokusajaAktivnosti")
    private long idPokusajaAktivnosti;
    @Column(name = "IdZahtjeva")
    private String idZahtjeva;
    @Column(name = "Vrsta")
    private String vrsta;
    @Column(name = "Sadrzaj")
    private String sadrzaj;
    @Column(name = "JeTacno")
    private boolean tacno;
    @Column(name = "DodijeljeniBodovi")
    private long dodijeljeniBodovi;
    @Column(name = "OsvojeniBodovi")
    private long osvojeniBodovi;
    @Column(name = "Zavrsena")
    private boolean zavrsena;

    protected PotezAktivnosti() { }

    public PotezAktivnosti(long pokusaj, PotezResponse potez) {
        idPokusajaAktivnosti = pokusaj;
        idZahtjeva = potez.idZahtjeva();
        vrsta = potez.vrsta();
        sadrzaj = potez.sadrzaj();
        tacno = potez.tacno();
        dodijeljeniBodovi = potez.dodijeljeniBodovi();
        osvojeniBodovi = potez.osvojeniBodovi();
        zavrsena = potez.zavrsena();
    }

    public PotezResponse odgovor() {
        return new PotezResponse(idZahtjeva, vrsta, sadrzaj, tacno,
                dodijeljeniBodovi, osvojeniBodovi, zavrsena);
    }
}
