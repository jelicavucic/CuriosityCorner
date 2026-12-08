package com.curiositycorner.app.service;

import com.curiositycorner.app.controller.RekordMemorijeController;
import com.curiositycorner.app.repository.PokusajAktivnostiRepository;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class RekordMemorijeTests {
    private final PristupIgraca pristup = mock(PristupIgraca.class);
    private final PokusajAktivnostiRepository pokusaji = mock(PokusajAktivnostiRepository.class);
    private final RekordMemorijeController kontroler = new RekordMemorijeController(pristup, pokusaji);

    @Test
    void nemaRekordaAkoNemaZavrsenihPokusaja() {
        when(pokusaji.najkraceVrijemeMemorijeMikrosekunde(5, 7)).thenReturn(null);
        assertNull(kontroler.rekord(5, 7).vrijemeUMilisekundama());
        verify(pristup).provjeri(5);
    }

    @Test
    void vracaNajkraceVrijemeOdvojenoOdBodova() {
        when(pokusaji.najkraceVrijemeMemorijeMikrosekunde(5, 7)).thenReturn(12_345_000L);
        assertEquals(12_345L, kontroler.rekord(5, 7).vrijemeUMilisekundama());
        verify(pristup).provjeri(5);
    }
}
