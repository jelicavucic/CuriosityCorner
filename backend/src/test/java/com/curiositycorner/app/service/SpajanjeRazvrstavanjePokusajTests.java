package com.curiositycorner.app.service;

import com.curiositycorner.app.dto.pokusaj.PotezResponse;
import org.junit.jupiter.api.Test;
import java.util.List;
import java.util.UUID;
import java.util.function.Function;
import com.curiositycorner.app.dto.spajanje.SpajanjeResponse;
import com.curiositycorner.app.dto.razvrstavanje.RazvrstavanjeResponse;
import com.curiositycorner.app.exception.ApiException;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class SpajanjeRazvrstavanjePokusajTests {
    @Test void provjeravaParoveIStavkeUnutarOdabraneAktivnosti() {
        var pokusaji = mock(PokusajAktivnostiService.class);
        var spajanje = mock(SpajanjeService.class);
        var razvrstavanje = mock(RazvrstavanjeService.class);
        when(spajanje.pronadji(10L)).thenReturn(new SpajanjeResponse(10L, true, List.of(
                new SpajanjeResponse.Par(1L, 1, 11, 12), new SpajanjeResponse.Par(2L, 2, 21, 22))));
        when(razvrstavanje.pronadji(10L)).thenReturn(new RazvrstavanjeResponse(10L, List.of(
                new RazvrstavanjeResponse.Grupa(1L, "A", null, List.of(new RazvrstavanjeResponse.Stavka(101L, 11))),
                new RazvrstavanjeResponse.Grupa(2L, "B", null, List.of(new RazvrstavanjeResponse.Stavka(102L, 21))))));
        when(pokusaji.evidentirajPotez(anyLong(), any(), anyString(), anyString(), any())).thenAnswer(call -> {
            Function<PokusajAktivnostiService.KontekstPoteza, PokusajAktivnostiService.ProvjerenRezultat> provjera = call.getArgument(4);
            var r = provjera.apply(new PokusajAktivnostiService.KontekstPoteza(5, 10, 10, List.of()));
            return new PotezResponse(call.getArgument(1).toString(), call.getArgument(2), call.getArgument(3), r.tacno(), r.bodovi(), r.bodovi(), r.zavrsena());
        });
        var servis = new SpajanjeRazvrstavanjePokusajService(pokusaji, spajanje, razvrstavanje);
        assertTrue(servis.spoj(5, UUID.randomUUID(), 11, 12).tacno());
        assertFalse(servis.spoj(5, UUID.randomUUID(), 11, 22).tacno());
        assertThrows(ApiException.class, () -> servis.spoj(5, UUID.randomUUID(), 11, 99));
        assertTrue(servis.razvrstaj(5, UUID.randomUUID(), 101, 1).tacno());
        assertFalse(servis.razvrstaj(5, UUID.randomUUID(), 101, 2).tacno());
        assertThrows(ApiException.class, () -> servis.razvrstaj(5, UUID.randomUUID(), 999, 1));
    }
    @Test void bodujeParcijalnoSaGreskamaBezNegativnihBodova() {
        var pogresno = new PotezResponse("a", "spajanje-par", "1:2", false, 0, 0, false);
        var prvo = SpajanjeRazvrstavanjePokusajService.rezultat(10, 2, 0, List.of(pogresno), true);
        assertEquals(4, prvo.bodovi());
        assertFalse(prvo.zavrsena());
        var zavrsno = SpajanjeRazvrstavanjePokusajService.rezultat(10, 2, 1, List.of(pogresno), true);
        assertEquals(4, zavrsno.bodovi());
        assertTrue(zavrsno.zavrsena());
        var bezBodova = SpajanjeRazvrstavanjePokusajService.rezultat(1, 2, 0, List.of(pogresno), true);
        assertEquals(0, bezBodova.bodovi());
        assertFalse(SpajanjeRazvrstavanjePokusajService.rezultat(10, 2, 1, List.of(), false).zavrsena());
    }
}
