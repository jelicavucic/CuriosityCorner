package com.curiositycorner.app.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "postavljeno_slovo")
public class PostavljenoSlovo {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "IdPostavljenogSlova")
    private Long id;
    @Column(name = "IdPokusajaAktivnosti")
    private long idPokusajaAktivnosti;
    @Column(name = "Pozicija")
    private int pozicija;
    @Column(name = "IzabraniZnak")
    private String izabraniZnak;
    @Column(name = "OcekivaniZnak")
    private String ocekivaniZnak;
    @Column(name = "RedniBrojPoteza")
    private int redniBrojPoteza;
    @Column(name = "JeTacno")
    private boolean tacno;

    protected PostavljenoSlovo() { }

    public PostavljenoSlovo(long idPokusajaAktivnosti, int pozicija, String izabraniZnak,
                            String ocekivaniZnak, int redniBrojPoteza, boolean tacno) {
        this.idPokusajaAktivnosti = idPokusajaAktivnosti;
        this.pozicija = pozicija;
        this.izabraniZnak = izabraniZnak;
        this.ocekivaniZnak = ocekivaniZnak;
        this.redniBrojPoteza = redniBrojPoteza;
        this.tacno = tacno;
    }

    public int getPozicija() { return pozicija; }
    public String getIzabraniZnak() { return izabraniZnak; }
    public String getOcekivaniZnak() { return ocekivaniZnak; }
    public int getRedniBrojPoteza() { return redniBrojPoteza; }
    public boolean isTacno() { return tacno; }
}
