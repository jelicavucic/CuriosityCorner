-- Pokrenuti nakon schema.sql, i za postojeću bazu.
USE curiosity_corner;

SET @cc_ddl = IF(EXISTS (
    SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'korisnik' AND COLUMN_NAME = 'EmailPotvrdjen'
), 'DO 0', 'ALTER TABLE korisnik ADD COLUMN EmailPotvrdjen DATETIME(3) NULL');
PREPARE cc_stmt FROM @cc_ddl;
EXECUTE cc_stmt;
DEALLOCATE PREPARE cc_stmt;

SET @cc_ddl = IF(EXISTS (
    SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'igrac' AND COLUMN_NAME = 'DatumRodjenja' AND IS_NULLABLE = 'NO'
), 'ALTER TABLE igrac MODIFY COLUMN DatumRodjenja DATE NULL', 'DO 0');
PREPARE cc_stmt FROM @cc_ddl;
EXECUTE cc_stmt;
DEALLOCATE PREPARE cc_stmt;

SET @cc_ddl = IF(EXISTS (
    SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'igrac' AND COLUMN_NAME = 'GrupaUzrasta'
), 'DO 0', 'ALTER TABLE igrac ADD COLUMN GrupaUzrasta ENUM(''4_5'', ''6_7'', ''8_9'', ''10_PLUS'') NULL');
PREPARE cc_stmt FROM @cc_ddl;
EXECUTE cc_stmt;
DEALLOCATE PREPARE cc_stmt;

SET @cc_ddl = IF(EXISTS (
    SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'igrac' AND COLUMN_NAME = 'KorisnickoIme'
), 'DO 0', 'ALTER TABLE igrac ADD COLUMN KorisnickoIme VARCHAR(20) NULL');
PREPARE cc_stmt FROM @cc_ddl;
EXECUTE cc_stmt;
DEALLOCATE PREPARE cc_stmt;

CREATE TABLE IF NOT EXISTS registracija_email (
    Email VARCHAR(255) NOT NULL,
    ZahtjevId CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    LozinkaHash VARCHAR(255) NOT NULL,
    KodHash VARCHAR(255) NOT NULL,
    Poslan DATETIME(3) NOT NULL,
    Pokusaji TINYINT UNSIGNED NOT NULL DEFAULT 0,
    PRIMARY KEY (Email),
    UNIQUE KEY (ZahtjevId)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
