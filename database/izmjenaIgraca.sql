show create table igrac;

alter table igrac
 ADD COLUMN GrupaUzrasta ENUM('4_5', '6_7', '8_9', '10_PLUS') NOT NULL;
 
alter table igrac
drop column DatumRodjenja;

DESCRIBE igrac;

SHOW COLUMNS FROM curiosity_corner.igrac;

alter table igrac
add column KorisnickoIme VARCHAR(20) NOT NULL;

describe korisnik;
