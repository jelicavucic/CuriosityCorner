package com.curiositycorner.app.service;

import com.curiositycorner.app.entity.*;
import com.curiositycorner.app.exception.ApiException;
import com.curiositycorner.app.repository.*;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import java.util.List;
import java.util.Optional;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class OsmosmjerkaPrikazTests {
    private final AktivnostRepository aktivnosti = mock(AktivnostRepository.class);
    private final OsmosmjerkaRepository osmosmjerke = mock(OsmosmjerkaRepository.class);
    private final SkrivenaRijecRepository rijeci = mock(SkrivenaRijecRepository.class);
    private final OsmosmjerkaService service = new OsmosmjerkaService(aktivnosti, osmosmjerke, rijeci);

    @Test
    void javniPrikazSadrziMrezuIRijeciBezKoordinata() {
        var aktivnost = mock(Aktivnost.class);
        var tip = mock(TipAktivnosti.class);
        var nivo = mock(Nivo.class);
        var igra = mock(Igrica.class);
        var mreza = mock(Osmosmjerka.class);
        var rijec = mock(SkrivenaRijec.class);
        when(aktivnosti.findById(1L)).thenReturn(Optional.of(aktivnost));
        when(aktivnost.getTip()).thenReturn(tip);
        when(tip.getOznaka()).thenReturn("osmosmjerka");
        when(aktivnost.getNivo()).thenReturn(nivo);
        when(nivo.getIgrica()).thenReturn(igra);
        when(igra.getStatus()).thenReturn("AKTIVNA");
        when(osmosmjerke.findById(1L)).thenReturn(Optional.of(mreza));
        when(mreza.getMreza()).thenReturn(List.of(List.of("P", "A", "S")));
        when(rijeci.findByIdAktivnostiOrderByIdAsc(1L)).thenReturn(List.of(rijec));
        when(rijec.getRijec()).thenReturn("PAS");
        var rezultat = service.prikazZaIgru(1L);
        assertEquals(List.of(List.of("P", "A", "S")), rezultat.mreza());
        assertEquals(List.of("PAS"), rezultat.rijeci());
        assertEquals(List.of("idAktivnosti", "mreza", "rijeci"),
                java.util.Arrays.stream(rezultat.getClass().getRecordComponents()).map(java.lang.reflect.RecordComponent::getName).toList());
    }

    @Test
    void neVracaNacrt() {
        var aktivnost = mock(Aktivnost.class);
        var tip = mock(TipAktivnosti.class);
        var nivo = mock(Nivo.class);
        var igra = mock(Igrica.class);
        when(aktivnosti.findById(1L)).thenReturn(Optional.of(aktivnost));
        when(aktivnost.getTip()).thenReturn(tip);
        when(tip.getOznaka()).thenReturn("osmosmjerka");
        when(aktivnost.getNivo()).thenReturn(nivo);
        when(nivo.getIgrica()).thenReturn(igra);
        when(igra.getStatus()).thenReturn("NACRT");
        assertEquals(HttpStatus.NOT_FOUND, assertThrows(ApiException.class, () -> service.prikazZaIgru(1L)).getStatus());
        verifyNoInteractions(osmosmjerke, rijeci);
    }

    @Test
    void provjeravaPutanjuIUObrnutomSmjeru() {
        var aktivnost = mock(Aktivnost.class);
        var tip = mock(TipAktivnosti.class);
        var nivo = mock(Nivo.class);
        var igra = mock(Igrica.class);
        var mreza = mock(Osmosmjerka.class);
        var rijec = new SkrivenaRijec(1L, "PAS", 0, 0, 0, 2);
        when(aktivnosti.findById(1L)).thenReturn(Optional.of(aktivnost));
        when(aktivnost.getTip()).thenReturn(tip);
        when(tip.getOznaka()).thenReturn("osmosmjerka");
        when(aktivnost.getNivo()).thenReturn(nivo);
        when(nivo.getIgrica()).thenReturn(igra);
        when(igra.getStatus()).thenReturn("AKTIVNA");
        when(osmosmjerke.findById(1L)).thenReturn(Optional.of(mreza));
        when(mreza.getMreza()).thenReturn(List.of(List.of("P", "A", "S", "P", "A", "S")));
        when(rijeci.findByIdAktivnostiOrderByIdAsc(1L)).thenReturn(List.of(rijec));
        assertTrue(service.provjeriPutanju(1L, 0, 0, 0, 2).tacan());
        assertTrue(service.provjeriPutanju(1L, 0, 2, 0, 0).tacan());
        assertTrue(service.provjeriPutanju(1L, 0, 3, 0, 5).tacan());
        assertTrue(service.provjeriPutanju(1L, 0, 5, 0, 3).tacan());
        assertFalse(service.provjeriPutanju(1L, 0, 0, 1, 2).tacan());
        var netacan = service.provjeriPutanju(1L, 0, 0, 0, 1);
        assertFalse(netacan.tacan());
        assertNull(netacan.rijec());
    }
}
