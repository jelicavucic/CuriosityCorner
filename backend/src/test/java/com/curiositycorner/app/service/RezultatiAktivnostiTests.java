package com.curiositycorner.app.service;

import com.curiositycorner.app.dto.pokusaj.PotezResponse;
import com.curiositycorner.app.entity.*;
import com.curiositycorner.app.repository.*;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class RezultatiAktivnostiTests {
    @Test void prikazujeRijeciIVrijemeSamoKadaSuSvePronadjene() {
        var pristup = mock(PristupIgraca.class);
        var igre = mock(PokusajIgreRepository.class);
        var pokusaji = mock(PokusajAktivnostiRepository.class);
        var aktivnosti = mock(AktivnostRepository.class);
        var potezi = mock(PotezAktivnostiRepository.class);
        var odabrane = mock(OdabraneAktivnostiRepository.class);
        var rijeci = mock(SkrivenaRijecRepository.class);
        var mreze = mock(MrezaOsmosmjerkePokusajaRepository.class);
        var osmosmjerke = new OsmosmjerkaPokusajService(mock(PokusajAktivnostiService.class), igre, pristup,
                mock(OsmosmjerkaService.class), rijeci, mreze);
        var servis = new RezultatiAktivnostiService(pristup, igre, pokusaji, aktivnosti, potezi, odabrane, rijeci, mreze, osmosmjerke);
        var pocetak = LocalDateTime.of(2026, 1, 1, 12, 0);
        var igra = new PokusajIgre(5, 2, 3, 10, pocetak);
        ReflectionTestUtils.setField(igra, "id", 30L);
        var pokusaj = new PokusajAktivnosti(30, 10, 1, pocetak);
        ReflectionTestUtils.setField(pokusaj, "id", 24L);
        pokusaj.upisiRezultat(5, false, pocetak.plusSeconds(48));
        var aktivnost = mock(Aktivnost.class);
        var tip = mock(TipAktivnosti.class);
        when(tip.getOznaka()).thenReturn("osmosmjerka");
        when(aktivnost.getTip()).thenReturn(tip);
        var pas = new SkrivenaRijec(10L, "PAS", 0, 0, 0, 2);
        var mac = new SkrivenaRijec(10L, "MAČ", 1, 0, 1, 2);
        ReflectionTestUtils.setField(pas, "id", 1L);
        ReflectionTestUtils.setField(mac, "id", 2L);
        var prvi = new PotezAktivnosti(24, new PotezResponse("1", "osmosmjerka-putanja", "0:0:0:2", true, 5, 5, false));
        var duplikat = new PotezAktivnosti(24, new PotezResponse("2", "osmosmjerka-putanja", "0:0:0:2", true, 0, 5, false));
        when(igre.findByIdIgracaOrderByVrijemePocetkaDescIdDesc(5)).thenReturn(List.of(igra));
        when(pokusaji.findByIdPokusajaIgreOrderByIdAsc(30)).thenReturn(List.of(pokusaj));
        when(aktivnosti.findById(10L)).thenReturn(Optional.of(aktivnost));
        when(odabrane.dohvati(30)).thenReturn(List.of(new OdabraneAktivnostiRepository.Odabrana(10, 1, 10)));
        when(rijeci.findByIdAktivnostiOrderByIdAsc(10L)).thenReturn(List.of(pas, mac));
        when(mreze.findById(24L)).thenReturn(Optional.of(new MrezaOsmosmjerkePokusaja(24, List.of(List.of("P", "A", "S"), List.of("M", "A", "Č")))));
        when(potezi.findByIdPokusajaAktivnostiOrderByIdAsc(24)).thenReturn(List.of(prvi, duplikat));
        var rezultat = servis.dohvati(5).getFirst();
        assertEquals(1, rezultat.osmosmjerka().pronadjenoRijeci());
        assertEquals(2, rezultat.osmosmjerka().ukupnoRijeci());
        assertEquals(48, rezultat.protekloSekundi());
        assertNull(rezultat.osmosmjerka().vrijemeDoSvihRijeciSekundi());
        assertEquals(10, rezultat.maksimalniBodovi());
        verify(pristup).provjeri(5);
        var drugi = new PotezAktivnosti(24, new PotezResponse("3", "osmosmjerka-putanja", "1:0:1:2", true, 5, 10, true));
        when(potezi.findByIdPokusajaAktivnostiOrderByIdAsc(24)).thenReturn(List.of(prvi, duplikat, drugi));
        assertEquals(48, servis.dohvati(5).getFirst().osmosmjerka().vrijemeDoSvihRijeciSekundi());
    }
}
