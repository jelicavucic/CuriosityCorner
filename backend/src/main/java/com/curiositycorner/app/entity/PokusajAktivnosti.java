package com.curiositycorner.app.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "pokusaj_aktivnosti")
public class PokusajAktivnosti {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "IdPokusajaAktivnosti")
    private Long id;
    @Column(name = "IdPokusajaIgre")
    private long idPokusajaIgre;
    @Column(name = "IdAktivnosti")
    private long idAktivnosti;
    @Column(name = "RedniBrojPokusaja")
    private int redniBrojPokusaja;
    @Column(name = "VrijemePocetka")
    private LocalDateTime vrijemePocetka;
    @Column(name = "VrijemeZavrsetka")
    private LocalDateTime vrijemeZavrsetka;
    @Column(name = "JeTacno")
    private Boolean tacno;
    @Column(name = "OsvojeniBodovi")
    private long osvojeniBodovi;

    protected PokusajAktivnosti() { }

    public PokusajAktivnosti(long igra, long aktivnost, int redniBroj, LocalDateTime sada) {
        idPokusajaIgre = igra;
        idAktivnosti = aktivnost;
        redniBrojPokusaja = redniBroj;
        vrijemePocetka = sada;
    }

    public Long getId() { return id; }
    public long getIdPokusajaIgre() { return idPokusajaIgre; }
    public long getIdAktivnosti() { return idAktivnosti; }
    public int getRedniBrojPokusaja() { return redniBrojPokusaja; }
    public LocalDateTime getVrijemePocetka() { return vrijemePocetka; }
    public LocalDateTime getVrijemeZavrsetka() { return vrijemeZavrsetka; }
    public Boolean getTacno() { return tacno; }
    public long getOsvojeniBodovi() { return osvojeniBodovi; }

    public void upisiRezultat(long bodovi, Boolean rezultat, LocalDateTime zavrsetak) {
        osvojeniBodovi = bodovi;
        tacno = rezultat;
        vrijemeZavrsetka = zavrsetak;
    }
}
