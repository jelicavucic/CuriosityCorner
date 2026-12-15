package com.curiositycorner.app.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "pregled_bajke")
public class PregledBajke {
    @Id
    @Column(name = "IdPokusajaAktivnosti")
    private Long idPokusajaAktivnosti;
    @Column(name = "PosljednjaPozicijaSekunde")
    private int posljednjaPozicijaSekunde;
    @Column(name = "JeZavrseno")
    private boolean zavrseno;

    protected PregledBajke() { }

    public PregledBajke(long idPokusajaAktivnosti) {
        this.idPokusajaAktivnosti = idPokusajaAktivnosti;
    }

    public int getPosljednjaPozicijaSekunde() { return posljednjaPozicijaSekunde; }
    public boolean isZavrseno() { return zavrseno; }
    public void postaviPoziciju(int sekunde) { posljednjaPozicijaSekunde = sekunde; }
    public void oznaciZavrsenim() { zavrseno = true; }
}
