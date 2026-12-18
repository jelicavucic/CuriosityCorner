package com.curiositycorner.app.service;

import com.curiositycorner.app.dto.pokusaj.PotezResponse;
import com.curiositycorner.app.entity.KarticaMemorije;
import com.curiositycorner.app.exception.ApiException;
import com.curiositycorner.app.repository.KarticaMemorijeRepository;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;
import java.util.*;
import java.util.function.Function;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class MemorijaPokusajTests {
    private KarticaMemorije kartica(long id, int par) {
        var k = new KarticaMemorije(10L, par, par);
        ReflectionTestUtils.setField(k, "id", id);
        return k;
    }

    @Test
    void cuvaPogresnePotezeIBodujeSvakiNoviParSamoJednom() {
        var pokusaji = mock(PokusajAktivnostiService.class);
        var kartice = mock(KarticaMemorijeRepository.class);
        var servis = new MemorijaPokusajService(pokusaji, mock(MemorijaService.class), kartice);
        when(kartice.findByIdAktivnostiOrderByBrojParaAscIdAsc(10L)).thenReturn(List.of(
                kartica(1, 1), kartica(2, 1), kartica(3, 2), kartica(4, 2)));
        var historija = new ArrayList<PotezResponse>();
        when(pokusaji.evidentirajPotez(anyLong(), any(), anyString(), anyString(), any())).thenAnswer(p -> {
            Function<PokusajAktivnostiService.KontekstPoteza, PokusajAktivnostiService.ProvjerenRezultat> provjera = p.getArgument(4);
            var rezultat = provjera.apply(new PokusajAktivnostiService.KontekstPoteza(24, 10, 11, List.copyOf(historija)));
            var potez = new PotezResponse(p.getArgument(1).toString(), p.getArgument(2), p.getArgument(3),
                    rezultat.tacno(), rezultat.bodovi(), rezultat.bodovi(), rezultat.zavrsena());
            historija.add(potez);
            return potez;
        });
        assertFalse(servis.odigraj(24, UUID.randomUUID(), 1, 3).tacno());
        var prvi = servis.odigraj(24, UUID.randomUUID(), 2, 1);
        assertTrue(prvi.tacno()); assertEquals(5, prvi.dodijeljeniBodovi()); assertFalse(prvi.zavrsena());
        assertThrows(ApiException.class, () -> servis.odigraj(24, UUID.randomUUID(), 1, 2));
        assertThrows(ApiException.class, () -> servis.odigraj(24, UUID.randomUUID(), 3, 9));
        var drugi = servis.odigraj(24, UUID.randomUUID(), 3, 4);
        assertTrue(drugi.tacno()); assertEquals(6, drugi.dodijeljeniBodovi()); assertTrue(drugi.zavrsena());
    }
}
