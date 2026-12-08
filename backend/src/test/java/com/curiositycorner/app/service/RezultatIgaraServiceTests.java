package com.curiositycorner.app.service;

import com.curiositycorner.app.dto.pokusaj.PotezResponse;
import com.curiositycorner.app.dto.pokusaj.RezultatIgreRequest;
import com.curiositycorner.app.entity.KarticaMemorije;
import com.curiositycorner.app.entity.SkrivenaRijec;
import com.curiositycorner.app.exception.ApiException;
import com.curiositycorner.app.repository.KarticaMemorijeRepository;
import com.curiositycorner.app.repository.SkrivenaRijecRepository;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.List;
import java.util.UUID;
import java.util.function.Function;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class RezultatIgaraServiceTests {
    private final PokusajAktivnostiService pokusaji = mock(PokusajAktivnostiService.class);
    private final MemorijaService memorije = mock(MemorijaService.class);
    private final OsmosmjerkaService osmosmjerke = mock(OsmosmjerkaService.class);
    private final KarticaMemorijeRepository kartice = mock(KarticaMemorijeRepository.class);
    private final SkrivenaRijecRepository rijeci = mock(SkrivenaRijecRepository.class);
    private final RezultatIgaraService servis = new RezultatIgaraService(pokusaji, memorije, osmosmjerke, kartice, rijeci);

    private void obradiSaMaksimumom(int maksimum) {
        when(pokusaji.evidentirajPotez(anyLong(), any(), anyString(), anyString(), any())).thenAnswer(p -> {
            Function<PokusajAktivnostiService.KontekstPoteza, PokusajAktivnostiService.ProvjerenRezultat> provjera = p.getArgument(4);
            var r = provjera.apply(new PokusajAktivnostiService.KontekstPoteza(24, 10, maksimum, List.of()));
            return new PotezResponse(p.getArgument(1).toString(), p.getArgument(2), p.getArgument(3),
                    r.tacno(), r.bodovi(), r.bodovi(), r.zavrsena());
        });
    }

    private KarticaMemorije kartica(long id) {
        var k = new KarticaMemorije(10L, 1, 1);
        ReflectionTestUtils.setField(k, "id", id);
        return k;
    }

    private SkrivenaRijec rijec(long id) {
        var r = new SkrivenaRijec(10L, "PAS", 0, 0, 0, 2);
        ReflectionTestUtils.setField(r, "id", id);
        return r;
    }

    @Test
    void memorijaDobijaPuniKonfiguriraniBrojBodova() {
        obradiSaMaksimumom(17);
        when(kartice.findByIdAktivnostiOrderByBrojParaAscIdAsc(10L)).thenReturn(List.of(kartica(1), kartica(2)));
        var rezultat = servis.memorija(24, new RezultatIgreRequest(UUID.randomUUID(), List.of(2L, 1L)));
        assertEquals(17, rezultat.osvojeniBodovi());
        assertTrue(rezultat.zavrsena());
        assertEquals("1,2", rezultat.sadrzaj());
    }

    @Test
    void memorijaNePrihvataNepotpunIliTudjiSkupKartica() {
        obradiSaMaksimumom(10);
        when(kartice.findByIdAktivnostiOrderByBrojParaAscIdAsc(10L)).thenReturn(List.of(kartica(1), kartica(2)));
        assertThrows(ApiException.class, () -> servis.memorija(24, new RezultatIgreRequest(UUID.randomUUID(), List.of(1L))));
        assertThrows(ApiException.class, () -> servis.memorija(24, new RezultatIgreRequest(UUID.randomUUID(), List.of(1L, 9L))));
    }

    @Test
    void osmosmjerkaRacunaDjelimicniRezultatIProvjeravaDuplikate() {
        obradiSaMaksimumom(10);
        when(rijeci.findByIdAktivnostiOrderByIdAsc(10L)).thenReturn(List.of(rijec(1), rijec(2), rijec(3), rijec(4)));
        var r = servis.osmosmjerka(24, new RezultatIgreRequest(UUID.randomUUID(), List.of(1L, 2L, 3L)));
        assertEquals(7, r.osvojeniBodovi());
        assertFalse(r.tacno());
        assertTrue(r.zavrsena());
        assertThrows(ApiException.class, () -> servis.osmosmjerka(24, new RezultatIgreRequest(UUID.randomUUID(), List.of(1L, 1L))));
        assertThrows(ApiException.class, () -> servis.osmosmjerka(24, new RezultatIgreRequest(UUID.randomUUID(), List.of(9L))));
    }

    @Test
    void osmosmjerkaPrihvataPrazanIPotpunRezultat() {
        obradiSaMaksimumom(10);
        when(rijeci.findByIdAktivnostiOrderByIdAsc(10L)).thenReturn(List.of(rijec(1), rijec(2)));
        assertEquals(0, servis.osmosmjerka(24, new RezultatIgreRequest(UUID.randomUUID(), List.of())).osvojeniBodovi());
        var potpun = servis.osmosmjerka(24, new RezultatIgreRequest(UUID.randomUUID(), List.of(1L, 2L)));
        assertEquals(10, potpun.osvojeniBodovi());
        assertTrue(potpun.tacno());
    }
}
