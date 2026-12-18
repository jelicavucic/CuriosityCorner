package com.curiositycorner.app.service;

import com.curiositycorner.app.config.MobilniKorisnik;
import com.curiositycorner.app.dto.pokusaj.OdgovorRequest;
import com.curiositycorner.app.dto.pokusaj.PocetakIgreRequest;
import com.curiositycorner.app.entity.*;
import com.curiositycorner.app.exception.ApiException;
import com.curiositycorner.app.repository.*;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;
import static org.springframework.http.HttpStatus.*;

class PokusajiServiceTests {
    private final PokusajIgreRepository igre = mock(PokusajIgreRepository.class);
    private final PokusajAktivnostiRepository pokusaji = mock(PokusajAktivnostiRepository.class);
    private final PotezAktivnostiRepository potezi = mock(PotezAktivnostiRepository.class);
    private final AktivnostRepository aktivnosti = mock(AktivnostRepository.class);
    private final NivoRepository nivoi = mock(NivoRepository.class);
    private final PristupIgraca pristup = new PristupIgraca(igre);
    private final OdabraneAktivnostiRepository odabrane = mock(OdabraneAktivnostiRepository.class);
    private final PokusajAktivnostiService aktivnostService =
            new PokusajAktivnostiService(igre, pokusaji, potezi, aktivnosti, pristup, odabrane);
    private final PokusajIgreService igraService =
            new PokusajIgreService(igre, pokusaji, aktivnosti, nivoi, pristup, aktivnostService, odabrane);

    @AfterEach
    void odjavi() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void otkljucavanjeKoristiNajboljiZavrseniPokusajUnutarIsteIgrice() {
        prijavi(9);
        when(igre.brojDostupnihProfila(5, 9)).thenReturn(1);
        var igrica = mock(Igrica.class);
        var nivo = mock(Nivo.class);
        when(igrica.getId()).thenReturn(2L);
        when(igrica.getStatus()).thenReturn("AKTIVNA");
        when(nivo.getId()).thenReturn(8L);
        when(nivo.getIgrica()).thenReturn(igrica);
        when(nivo.getBodoviZaOtkljucavanje()).thenReturn(10);
        when(nivoi.findById(8L)).thenReturn(Optional.of(nivo));
        var raniji = new PokusajIgre(5, 2, 7, 10, java.time.LocalDateTime.now());
        raniji.evidentirajBodove(6);
        raniji.zatvori(PokusajIgre.Status.ZAVRSEN, java.time.LocalDateTime.now());
        var ista = new PokusajIgre(5, 2, 7, 10, java.time.LocalDateTime.now());
        ista.evidentirajBodove(5);
        ista.zatvori(PokusajIgre.Status.ZAVRSEN, java.time.LocalDateTime.now());
        var drugaIgra = new PokusajIgre(5, 3, 9, 10, java.time.LocalDateTime.now());
        drugaIgra.evidentirajBodove(10);
        drugaIgra.zatvori(PokusajIgre.Status.ZAVRSEN, java.time.LocalDateTime.now());
        when(igre.findByIdIgracaAndStatusInOrderByIdNivoa(5, List.of(PokusajIgre.Status.ZAVRSEN, PokusajIgre.Status.PREKINUT, PokusajIgre.Status.U_TOKU))).thenReturn(List.of(raniji, ista, drugaIgra));
        assertEquals(FORBIDDEN, assertThrows(ApiException.class, () -> igraService.zapocni(new PocetakIgreRequest(5L, 2L, 8L))).getStatus());
        verify(igre, never()).save(any(PokusajIgre.class));
        raniji.evidentirajBodove(10);
        raniji.zatvori(PokusajIgre.Status.PREKINUT, java.time.LocalDateTime.now());
        // Nakon provjere otključavanja servis nastavlja na provjeru sadržaja nivoa.
        assertEquals(CONFLICT, assertThrows(ApiException.class, () -> igraService.zapocni(new PocetakIgreRequest(5L, 2L, 8L))).getStatus());
    }

    @Test
    void napredakUzimaNajboljiPrekinutiIliZavrseniAliBrojiSamoZavrseneNivoe() {
        prijavi(9);
        when(igre.brojDostupnihProfila(5, 9)).thenReturn(1);
        var zavrseni = new PokusajIgre(5, 2, 7, 50, java.time.LocalDateTime.now());
        zavrseni.evidentirajBodove(20);
        zavrseni.zatvori(PokusajIgre.Status.ZAVRSEN, java.time.LocalDateTime.now());
        var prekinuti = new PokusajIgre(5, 2, 7, 50, java.time.LocalDateTime.now());
        prekinuti.evidentirajBodove(40);
        prekinuti.zatvori(PokusajIgre.Status.PREKINUT, java.time.LocalDateTime.now());
        when(igre.findByIdIgracaAndStatusInOrderByIdNivoa(5, List.of(PokusajIgre.Status.ZAVRSEN, PokusajIgre.Status.PREKINUT, PokusajIgre.Status.U_TOKU)))
                .thenReturn(List.of(zavrseni, prekinuti));
        var rezultat = new NapredakIgracaService(igre, pristup).napredak(5);
        assertEquals(40, rezultat.ukupniBodovi());
        assertEquals(1, rezultat.brojZavrsenihNivoa());
        assertEquals(40, rezultat.nivoi().getFirst().najboljiBodovi());
    }

    @Test
    void bodoviOtvorenogPokusajaVidljiviSuBezProglasavanjaNivoaZavrsenim() {
        prijavi(9);
        when(igre.brojDostupnihProfila(5, 9)).thenReturn(1);
        var otvoreni = new PokusajIgre(5, 2, 7, 50, java.time.LocalDateTime.now());
        otvoreni.evidentirajBodove(40);
        when(igre.findByIdIgracaAndStatusInOrderByIdNivoa(5, List.of(PokusajIgre.Status.ZAVRSEN, PokusajIgre.Status.PREKINUT, PokusajIgre.Status.U_TOKU)))
                .thenReturn(List.of(otvoreni));
        var rezultat = new NapredakIgracaService(igre, pristup).napredak(5);
        assertEquals(40, rezultat.ukupniBodovi());
        assertEquals(0, rezultat.brojZavrsenihNivoa());
        assertEquals(PokusajIgre.Status.U_TOKU, otvoreni.getStatus());
    }

    @Test
    void noviUlazakOznaciRanijiOtvoreniPokusajKaoPrekinutICuvaBodove() {
        prijavi(9);
        when(igre.brojDostupnihProfila(5, 9)).thenReturn(1);
        var igrica = mock(Igrica.class);
        var nivo = mock(Nivo.class);
        var aktivnost = mock(Aktivnost.class);
        when(igrica.getId()).thenReturn(2L);
        when(igrica.getStatus()).thenReturn("AKTIVNA");
        when(nivo.getId()).thenReturn(8L);
        when(nivo.getIgrica()).thenReturn(igrica);
        when(nivoi.findById(8L)).thenReturn(Optional.of(nivo));
        when(aktivnost.getId()).thenReturn(11L);
        when(aktivnost.getBrojBodova()).thenReturn(10);
        when(aktivnosti.findByNivoIdOrderByRedniBrojAsc(8L)).thenReturn(List.of(aktivnost));
        var otvoreni = new PokusajIgre(5, 2, 8, 10, java.time.LocalDateTime.now());
        ReflectionTestUtils.setField(otvoreni, "id", 30L);
        var dio = new PokusajAktivnosti(30, 11, 1, java.time.LocalDateTime.now());
        dio.upisiRezultat(4, true, null);
        when(igre.otvoreniZaNivo(5, 8, PokusajIgre.Status.U_TOKU)).thenReturn(List.of(otvoreni));
        when(pokusaji.findByIdPokusajaIgreOrderByIdAsc(30)).thenReturn(List.of(dio));
        when(igre.save(any(PokusajIgre.class))).thenAnswer(call -> {
            PokusajIgre novi = call.getArgument(0);
            ReflectionTestUtils.setField(novi, "id", 31L);
            return novi;
        });
        var novi = igraService.zapocni(new PocetakIgreRequest(5L, 2L, 8L));
        assertEquals(PokusajIgre.Status.PREKINUT, otvoreni.getStatus());
        assertEquals(4, otvoreni.getOsvojeniBodovi());
        assertEquals(31, novi.id());
        assertEquals(PokusajIgre.Status.U_TOKU, novi.status());
    }

    @Test
    void tokPitanjaCuvanjePonovljeniZahtjevNastavakIZavrsetak() {
        prijavi(9);
        when(igre.brojDostupnihProfila(5, 9)).thenReturn(1);
        var igrica = mock(Igrica.class);
        var nivo = mock(Nivo.class);
        var zadatak = mock(Aktivnost.class);
        when(igrica.getId()).thenReturn(2L);
        when(igrica.getStatus()).thenReturn("AKTIVNA");
        when(nivo.getId()).thenReturn(8L);
        when(nivo.getIgrica()).thenReturn(igrica);
        when(zadatak.getId()).thenReturn(11L);
        when(zadatak.getNivo()).thenReturn(nivo);
        when(zadatak.getBrojBodova()).thenReturn(10);
        when(nivoi.findById(8L)).thenReturn(Optional.of(nivo));
        when(aktivnosti.findByNivoIdOrderByRedniBrojAsc(8L)).thenReturn(List.of(zadatak));
        when(aktivnosti.pronadjiZaIzmjenu(11L)).thenReturn(Optional.of(zadatak));
        when(igre.save(any(PokusajIgre.class))).thenAnswer(poziv -> {
            PokusajIgre igra = poziv.getArgument(0);
            ReflectionTestUtils.setField(igra, "id", 30L);
            when(igre.zakljucaj(30)).thenReturn(Optional.of(igra));
            when(igre.zakljucajZaAktivnost(24)).thenReturn(Optional.of(igra));
            when(igre.findById(30L)).thenReturn(Optional.of(igra));
            return igra;
        });
        when(pokusaji.save(any(PokusajAktivnosti.class))).thenAnswer(poziv -> {
            PokusajAktivnosti p = poziv.getArgument(0);
            ReflectionTestUtils.setField(p, "id", 24L);
            when(pokusaji.findById(24L)).thenReturn(Optional.of(p));
            when(pokusaji.findByIdPokusajaIgreOrderByIdAsc(30)).thenReturn(List.of(p));
            return p;
        });
        when(potezi.save(any(PotezAktivnosti.class))).thenAnswer(poziv -> {
            PotezAktivnosti p = poziv.getArgument(0);
            when(potezi.findByIdPokusajaAktivnostiAndIdZahtjeva(24, p.odgovor().idZahtjeva()))
                    .thenReturn(Optional.of(p));
            when(potezi.findByIdPokusajaAktivnostiOrderByIdAsc(24)).thenReturn(List.of(p));
            return p;
        });
        var opcije = mock(PonudjeniOdgovorRepository.class);
        var opcija = mock(PonudjeniOdgovor.class);
        when(opcija.getId()).thenReturn(7L);
        when(opcija.isTacan()).thenReturn(true);
        when(opcije.findByIdAktivnostiOrderByRedniBrojAsc(11L)).thenReturn(List.of(opcija));
        var pitanja = new IgraPitanjaService(aktivnostService, mock(PitanjeRepository.class), opcije);

        assertEquals(30L, igraService.zapocni(new PocetakIgreRequest(5L, 2L, 8L)).id());
        assertEquals(24L, aktivnostService.zapocni(30, 11).id());
        assertEquals(CONFLICT, assertThrows(ApiException.class, () -> igraService.zavrsi(30)).getStatus());

        var zahtjev = new OdgovorRequest(UUID.randomUUID(), 7L);
        assertEquals(BAD_REQUEST, assertThrows(ApiException.class,
                () -> pitanja.odgovori(24, new OdgovorRequest(UUID.randomUUID(), 99L))).getStatus());
        var rezultat = pitanja.odgovori(24, zahtjev);
        assertEquals(10, rezultat.osvojeniBodovi());
        assertEquals(rezultat, pitanja.odgovori(24, zahtjev));
        assertEquals(CONFLICT, assertThrows(ApiException.class,
                () -> pitanja.odgovori(24, new OdgovorRequest(zahtjev.idZahtjeva(), 8L))).getStatus());
        verify(potezi).save(any(PotezAktivnosti.class));
        assertEquals(List.of(rezultat), aktivnostService.dohvati(24).potezi());
        assertEquals(10, igraService.dohvati(30).osvojeniBodovi());
        assertEquals(PokusajIgre.Status.ZAVRSEN, igraService.zavrsi(30).status());
        assertEquals(rezultat, pitanja.odgovori(24, zahtjev));
        assertEquals(CONFLICT, assertThrows(ApiException.class,
                () -> pitanja.odgovori(24, new OdgovorRequest(UUID.randomUUID(), 7L))).getStatus());

        prijavi(10);
        assertEquals(NOT_FOUND, assertThrows(ApiException.class, () -> aktivnostService.dohvati(24)).getStatus());
        assertEquals(NOT_FOUND, assertThrows(ApiException.class, () -> igraService.dohvati(30)).getStatus());
        assertEquals(NOT_FOUND, assertThrows(ApiException.class, () ->
                new NapredakIgracaService(igre, pristup).historija(5)).getStatus());
    }

    @Test
    void pocetakCuvaNajvisePetOdabranihSaNjihovimBodovima() {
        prijavi(9);
        when(igre.brojDostupnihProfila(5, 9)).thenReturn(1);
        var igrica = mock(Igrica.class);
        var nivo = mock(Nivo.class);
        when(igrica.getId()).thenReturn(2L);
        when(igrica.getStatus()).thenReturn("AKTIVNA");
        when(nivo.getId()).thenReturn(8L);
        when(nivo.getIgrica()).thenReturn(igrica);
        when(nivoi.findById(8L)).thenReturn(Optional.of(nivo));
        var zadaci = java.util.stream.LongStream.rangeClosed(1, 7).mapToObj(id -> {
            var a = mock(Aktivnost.class);
            when(a.getId()).thenReturn(id);
            when(a.getBrojBodova()).thenReturn(10);
            return a;
        }).toList();
        when(aktivnosti.findByNivoIdOrderByRedniBrojAsc(8L)).thenReturn(zadaci);
        when(igre.save(any(PokusajIgre.class))).thenAnswer(poziv -> {
            PokusajIgre igra = poziv.getArgument(0);
            ReflectionTestUtils.setField(igra, "id", 30L);
            return igra;
        });

        var odgovor = igraService.zapocni(new PocetakIgreRequest(5L, 2L, 8L));
        assertEquals(50, odgovor.maksimalniBodovi());
        var izabrani = org.mockito.ArgumentCaptor.forClass(Long.class);
        verify(odabrane, times(5)).sacuvaj(eq(30L), izabrani.capture(), anyInt(), eq(10));
        assertEquals(5, izabrani.getAllValues().stream().distinct().count());
    }

    @Test
    void zavrsetakZahtijevaIzabraneNeSveAktivnostiNivoa() {
        prijavi(9);
        when(igre.brojDostupnihProfila(5, 9)).thenReturn(1);
        var igra = new PokusajIgre(5, 2, 8, 10, java.time.LocalDateTime.now());
        ReflectionTestUtils.setField(igra, "id", 30L);
        var pokusaj = new PokusajAktivnosti(30, 11, 1, java.time.LocalDateTime.now());
        ReflectionTestUtils.setField(pokusaj, "id", 24L);
        when(igre.zakljucaj(30)).thenReturn(Optional.of(igra));
        when(odabrane.dohvati(30)).thenReturn(List.of(new OdabraneAktivnostiRepository.Odabrana(11, 1, 10)));
        when(pokusaji.findByIdPokusajaIgreOrderByIdAsc(30)).thenReturn(List.of(pokusaj));
        assertEquals(CONFLICT, assertThrows(ApiException.class, () -> igraService.zavrsi(30)).getStatus());
        pokusaj.upisiRezultat(10, true, java.time.LocalDateTime.now());
        assertEquals(PokusajIgre.Status.ZAVRSEN, igraService.zavrsi(30).status());
        verify(aktivnosti, never()).findByNivoIdOrderByRedniBrojAsc(anyLong());
    }

    @Test
    void neDopustaAktivnostKojaNijeOdabranaZaPokusaj() {
        prijavi(9);
        when(igre.brojDostupnihProfila(5, 9)).thenReturn(1);
        var igra = new PokusajIgre(5, 2, 8, 10, java.time.LocalDateTime.now());
        var nivo = mock(Nivo.class);
        var aktivnost = mock(Aktivnost.class);
        when(nivo.getId()).thenReturn(8L);
        when(aktivnost.getNivo()).thenReturn(nivo);
        when(igre.zakljucaj(30)).thenReturn(Optional.of(igra));
        when(aktivnosti.pronadjiZaIzmjenu(12L)).thenReturn(Optional.of(aktivnost));
        when(odabrane.dohvati(30)).thenReturn(List.of(new OdabraneAktivnostiRepository.Odabrana(11, 1, 10)));
        assertEquals(BAD_REQUEST, assertThrows(ApiException.class, () -> aktivnostService.zapocni(30, 12)).getStatus());
        verify(pokusaji, never()).save(any());
    }

    @Test
    void bezMobilnogIdentitetaNeProvjeravaProfilUBazi() {
        assertEquals(UNAUTHORIZED, assertThrows(ApiException.class, () -> pristup.provjeri(5)).getStatus());
        verifyNoInteractions(igre);
    }

    private void prijavi(long id) {
        SecurityContextHolder.getContext().setAuthentication(UsernamePasswordAuthenticationToken.authenticated(
                new MobilniKorisnik(id), null, List.of(new SimpleGrantedAuthority("ROLE_KORISNIK"))));
    }
}
