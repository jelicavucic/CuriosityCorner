package com.curiositycorner.app.service;

import com.curiositycorner.app.dto.pokusaj.PotezResponse;
import com.curiositycorner.app.entity.MrezaOsmosmjerkePokusaja;
import com.curiositycorner.app.entity.SkrivenaRijec;
import com.curiositycorner.app.entity.PokusajIgre;
import com.curiositycorner.app.dto.pokusaj.PokusajAktivnostiResponse;
import com.curiositycorner.app.repository.*;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;
import java.util.*;
import java.util.function.Function;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class OsmosmjerkaPokusajTests {
    @Test
    void djelimicniZavrsetakCuvaPostojeceBodoveBezDodavanjaNovih() {
        var pokusaji = mock(PokusajAktivnostiService.class);
        var rijeci = mock(SkrivenaRijecRepository.class);
        var mreze = mock(MrezaOsmosmjerkePokusajaRepository.class);
        var servis = new OsmosmjerkaPokusajService(pokusaji, mock(PokusajIgreRepository.class),
                mock(PristupIgraca.class), mock(OsmosmjerkaService.class), rijeci, mreze);
        when(mreze.findById(24L)).thenReturn(Optional.of(new MrezaOsmosmjerkePokusaja(24, List.of(List.of("P", "A", "S")))));
        when(rijeci.findByIdAktivnostiOrderByIdAsc(10L)).thenReturn(List.of(new SkrivenaRijec(10L, "PAS", 0, 0, 0, 2)));
        when(pokusaji.evidentirajPotez(anyLong(), any(), anyString(), anyString(), any())).thenAnswer(p -> {
            Function<PokusajAktivnostiService.KontekstPoteza, PokusajAktivnostiService.ProvjerenRezultat> provjera = p.getArgument(4);
            var r = provjera.apply(new PokusajAktivnostiService.KontekstPoteza(24, 10, 10, List.of()));
            return new PotezResponse(p.getArgument(1).toString(), p.getArgument(2), p.getArgument(3), r.tacno(), r.bodovi(), 5 + r.bodovi(), r.zavrsena());
        });
        var rezultat = servis.zavrsiDjelimicno(24, UUID.randomUUID());
        assertTrue(rezultat.zavrsena());
        assertEquals(0, rezultat.dodijeljeniBodovi());
        assertEquals(5, rezultat.osvojeniBodovi());
    }
    @Test
    void ponovnoOtvaranjeVracaIstuMrezuIPrikazujeOsvojeneBodove() {
        var pokusaji = mock(PokusajAktivnostiService.class);
        var igre = mock(PokusajIgreRepository.class);
        var pristup = mock(PristupIgraca.class);
        var konfiguracije = mock(OsmosmjerkaService.class);
        var rijeci = mock(SkrivenaRijecRepository.class);
        var mreze = mock(MrezaOsmosmjerkePokusajaRepository.class);
        var servis = new OsmosmjerkaPokusajService(pokusaji, igre, pristup, konfiguracije, rijeci, mreze);
        var igra = new PokusajIgre(5, 2, 8, 10, java.time.LocalDateTime.now());
        var mreza = List.of(List.of("P", "A", "S"));
        var pas = new SkrivenaRijec(10L, "PAS", 0, 0, 0, 2);
        ReflectionTestUtils.setField(pas, "id", 1L);
        var prethodni = new PotezResponse(UUID.randomUUID().toString(), "osmosmjerka-putanja", "0:0:0:2", true, 10, 10, true);
        when(igre.zakljucajZaAktivnost(24)).thenReturn(Optional.of(igra));
        when(pokusaji.dohvati(24)).thenReturn(new PokusajAktivnostiResponse(24, 30, 10, 1,
                PokusajIgre.Status.ZAVRSEN, java.time.LocalDateTime.now(), java.time.LocalDateTime.now(), true, 10, List.of(prethodni)));
        when(konfiguracije.prikazZaIgru(10L)).thenReturn(new OsmosmjerkaService.PrikazZaIgru(10L, mreza, List.of("PAS")));
        when(rijeci.findByIdAktivnostiOrderByIdAsc(10L)).thenReturn(List.of(pas));
        when(mreze.findById(24L)).thenReturn(Optional.of(new MrezaOsmosmjerkePokusaja(24, mreza)));

        var prikaz = servis.dohvati(24);
        assertEquals(mreza, prikaz.mreza());
        assertEquals(List.of(1L), prikaz.pronadjeneId());
        assertEquals(10, prikaz.osvojeniBodovi());
        verify(pristup).provjeri(5);
        verify(mreze, never()).save(any());
    }

    @Test
    void provjeravaPravuMrezuUDvaSmjeraIUkljucujeDvoslov() {
        var mreza = List.of(List.of("LJ", "U", "B", "A", "V"));
        assertEquals("LJUBAV", ProvjeraMreze.procitaj(mreza, new ProvjeraMreze.Putanja(0, 0, 0, 4)).orElseThrow());
        assertEquals("VABULJ", ProvjeraMreze.procitaj(mreza, new ProvjeraMreze.Putanja(0, 4, 0, 0)).orElseThrow());
        assertTrue(ProvjeraMreze.procitaj(mreza, new ProvjeraMreze.Putanja(0, 0, 2, 3)).isEmpty());
        assertTrue(ProvjeraMreze.procitaj(mreza, new ProvjeraMreze.Putanja(0, 0, 0, 9)).isEmpty());
    }

    @Test
    void bodujeSamoNoveTacneRijeciIPriznajeObaSmjera() {
        var pokusaji = mock(PokusajAktivnostiService.class);
        var rijeci = mock(SkrivenaRijecRepository.class);
        var mreze = mock(MrezaOsmosmjerkePokusajaRepository.class);
        var servis = new OsmosmjerkaPokusajService(pokusaji, mock(PokusajIgreRepository.class),
                mock(PristupIgraca.class), mock(OsmosmjerkaService.class), rijeci, mreze);
        var pas = new SkrivenaRijec(10L, "PAS", 0, 0, 0, 2);
        var mac = new SkrivenaRijec(10L, "MAČ", 1, 0, 1, 2);
        ReflectionTestUtils.setField(pas, "id", 1L);
        ReflectionTestUtils.setField(mac, "id", 2L);
        when(rijeci.findByIdAktivnostiOrderByIdAsc(10L)).thenReturn(List.of(pas, mac));
        when(mreze.findById(24L)).thenReturn(Optional.of(new MrezaOsmosmjerkePokusaja(24,
                List.of(List.of("P", "A", "S"), List.of("M", "A", "Č")))));
        var historija = new ArrayList<PotezResponse>();
        when(pokusaji.evidentirajPotez(anyLong(), any(), anyString(), anyString(), any())).thenAnswer(p -> {
            Function<PokusajAktivnostiService.KontekstPoteza, PokusajAktivnostiService.ProvjerenRezultat> provjera = p.getArgument(4);
            var rezultat = provjera.apply(new PokusajAktivnostiService.KontekstPoteza(24, 10, 10, List.copyOf(historija)));
            var potez = new PotezResponse(p.getArgument(1).toString(), p.getArgument(2), p.getArgument(3),
                    rezultat.tacno(), rezultat.bodovi(), rezultat.bodovi(), rezultat.zavrsena());
            historija.add(potez);
            return potez;
        });
        var prvi = servis.odigraj(24, UUID.randomUUID(), 0, 2, 0, 0);
        assertTrue(prvi.tacno()); assertEquals(5, prvi.dodijeljeniBodovi()); assertFalse(prvi.zavrsena());
        var duplikat = servis.odigraj(24, UUID.randomUUID(), 0, 0, 0, 2);
        assertTrue(duplikat.tacno()); assertEquals(0, duplikat.dodijeljeniBodovi());
        var netacan = servis.odigraj(24, UUID.randomUUID(), 0, 0, 0, 1);
        assertFalse(netacan.tacno()); assertEquals(0, netacan.dodijeljeniBodovi());
        var drugi = servis.odigraj(24, UUID.randomUUID(), 1, 0, 1, 2);
        assertEquals(5, drugi.dodijeljeniBodovi()); assertTrue(drugi.zavrsena());
    }
}
