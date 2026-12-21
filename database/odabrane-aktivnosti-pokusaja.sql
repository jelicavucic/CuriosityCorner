-- Trajni potezi aktivnosti potrebni su za zajedničko bodovanje.
CREATE TABLE IF NOT EXISTS curiosity_corner.potez_aktivnosti (
  IdPoteza BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  IdPokusajaAktivnosti BIGINT UNSIGNED NOT NULL,
  IdZahtjeva CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  Vrsta VARCHAR(80) NOT NULL,
  Sadrzaj TEXT NOT NULL,
  JeTacno BOOLEAN NOT NULL,
  DodijeljeniBodovi INT UNSIGNED NOT NULL,
  OsvojeniBodovi INT UNSIGNED NOT NULL,
  Zavrsena BOOLEAN NOT NULL,
  PRIMARY KEY (IdPoteza),
  UNIQUE KEY UQ_POTEZ_AKTIVNOSTI_ZAHTJEV (IdPokusajaAktivnosti, IdZahtjeva),
  KEY IX_POTEZ_AKTIVNOSTI_REDOSLIJED (IdPokusajaAktivnosti, IdPoteza),
  CONSTRAINT FK_POTEZ_AKTIVNOSTI_POKUSAJ FOREIGN KEY (IdPokusajaAktivnosti)
    REFERENCES curiosity_corner.pokusaj_aktivnosti (IdPokusajaAktivnosti)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Izbor aktivnosti za pojedinačni pokušaj nivoa.
-- Pokrenuti u postojećoj bazi nakon što su kreirane tabele pokusaj_igre i aktivnost.
CREATE TABLE IF NOT EXISTS curiosity_corner.odabrana_aktivnost_pokusaja (
  IdPokusajaIgre BIGINT UNSIGNED NOT NULL,
  IdAktivnosti BIGINT UNSIGNED NOT NULL,
  RedniBroj INT UNSIGNED NOT NULL,
  MaksimalniBodovi INT UNSIGNED NOT NULL,
  PRIMARY KEY (IdPokusajaIgre, IdAktivnosti),
  UNIQUE KEY UQ_ODABRANA_AKTIVNOST_REDOSLIJED (IdPokusajaIgre, RedniBroj),
  KEY IX_ODABRANA_AKTIVNOST (IdAktivnosti),
  CONSTRAINT FK_ODABRANA_AKTIVNOST_POKUSAJ FOREIGN KEY (IdPokusajaIgre)
    REFERENCES curiosity_corner.pokusaj_igre (IdPokusajaIgre) ON DELETE CASCADE,
  CONSTRAINT FK_ODABRANA_AKTIVNOST_AKTIVNOST FOREIGN KEY (IdAktivnosti)
    REFERENCES curiosity_corner.aktivnost (IdAktivnosti) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Mreža pripada pojedinačnom pokušaju aktivnosti, a ne zajedničkoj konfiguraciji igrice.
CREATE TABLE IF NOT EXISTS curiosity_corner.mreza_osmosmjerke_pokusaja (
  IdPokusajaAktivnosti BIGINT UNSIGNED NOT NULL,
  Mreza JSON NOT NULL,
  PRIMARY KEY (IdPokusajaAktivnosti),
  CONSTRAINT FK_MREZA_OSMOSMJERKE_POKUSAJ FOREIGN KEY (IdPokusajaAktivnosti)
    REFERENCES curiosity_corner.pokusaj_aktivnosti (IdPokusajaAktivnosti) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
