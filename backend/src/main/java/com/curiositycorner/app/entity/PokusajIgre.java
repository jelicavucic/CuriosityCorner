package com.curiositycorner.app.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "pokusaj_igre")
public class PokusajIgre {
    public enum Status { U_TOKU, ZAVRSEN, PREKINUT }

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "IdPokusajaIgre")
    private Long id;
    @Column(name = "IdIgraca")
    private long idIgraca;
    @Column(name = "IdIgrice")
    private long idIgrice;
    @Column(name = "IdNivoa")
    private long idNivoa;
    @Column(name = "VrijemePocetka")
    private LocalDateTime vrijemePocetka;
    @Column(name = "VrijemeZavrsetka")
    private LocalDateTime vrijemeZavrsetka;
    @Column(name = "OsvojeniBodovi")
    private long osvojeniBodovi;
    @Column(name = "MaksimalniBodovi")
    private long maksimalniBodovi;
    @Enumerated(EnumType.STRING)
    @Column(name = "Status")
    private Status status;

    protected PokusajIgre() { }

    public PokusajIgre(long igrac, long igrica, long nivo, long maksimum, LocalDateTime sada) {
        idIgraca = igrac;
        idIgrice = igrica;
        idNivoa = nivo;
        maksimalniBodovi = maksimum;
        vrijemePocetka = sada;
        status = Status.U_TOKU;
    }

    public Long getId() { return id; }
    public long getIdIgraca() { return idIgraca; }
    public long getIdIgrice() { return idIgrice; }
    public long getIdNivoa() { return idNivoa; }
    public LocalDateTime getVrijemePocetka() { return vrijemePocetka; }
    public LocalDateTime getVrijemeZavrsetka() { return vrijemeZavrsetka; }
    public long getOsvojeniBodovi() { return osvojeniBodovi; }
    public long getMaksimalniBodovi() { return maksimalniBodovi; }
    public Status getStatus() { return status; }

    public void evidentirajBodove(long bodovi) { osvojeniBodovi = bodovi; }

    public void zatvori(Status noviStatus, LocalDateTime sada) {
        status = noviStatus;
        vrijemeZavrsetka = sada;
    }
}
