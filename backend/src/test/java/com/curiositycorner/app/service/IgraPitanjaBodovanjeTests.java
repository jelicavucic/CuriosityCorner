package com.curiositycorner.app.service;

import com.curiositycorner.app.dto.pokusaj.OdgovorRequest;
import com.curiositycorner.app.dto.pokusaj.PotezResponse;
import com.curiositycorner.app.entity.PonudjeniOdgovor;
import com.curiositycorner.app.repository.PitanjeRepository;
import com.curiositycorner.app.repository.PonudjeniOdgovorRepository;
import org.junit.jupiter.api.Test;
import java.util.List;
import java.util.UUID;
import java.util.function.Function;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class IgraPitanjaBodovanjeTests {
    @Test void greskeSmanjujuBodoveAliNeZavrsavajuPitanje() {
        var servis = mock(PokusajAktivnostiService.class);
        var odgovori = mock(PonudjeniOdgovorRepository.class);
        var pogresan = mock(PonudjeniOdgovor.class);
        var tacan = mock(PonudjeniOdgovor.class);
        when(pogresan.getId()).thenReturn(1L);
        when(tacan.getId()).thenReturn(2L);
        when(tacan.isTacan()).thenReturn(true);
        when(odgovori.findByIdAktivnostiOrderByRedniBrojAsc(10L)).thenReturn(List.of(pogresan, tacan));
        var prethodni = new java.util.ArrayList<PotezResponse>();
        when(servis.evidentirajPotez(anyLong(), any(), anyString(), anyString(), any())).thenAnswer(call -> {
            Function<PokusajAktivnostiService.KontekstPoteza, PokusajAktivnostiService.ProvjerenRezultat> provjera = call.getArgument(4);
            var r = provjera.apply(new PokusajAktivnostiService.KontekstPoteza(5, 10, 10, List.copyOf(prethodni)));
            var potez = new PotezResponse(call.getArgument(1).toString(), "odgovori", call.getArgument(3), r.tacno(), r.bodovi(), r.bodovi(), r.zavrsena());
            prethodni.add(potez);
            return potez;
        });
        var pitanja = new IgraPitanjaService(servis, mock(PitanjeRepository.class), odgovori);
        var prvi = pitanja.odgovori(5, new OdgovorRequest(UUID.randomUUID(), 1L));
        assertFalse(prvi.zavrsena());
        assertEquals(0, prvi.osvojeniBodovi());
        var drugi = pitanja.odgovori(5, new OdgovorRequest(UUID.randomUUID(), 2L));
        assertTrue(drugi.zavrsena());
        assertEquals(8, drugi.osvojeniBodovi());
    }
}
