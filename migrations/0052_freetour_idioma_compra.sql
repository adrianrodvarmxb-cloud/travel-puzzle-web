-- REQ-11540 (frente #1425): idioma en que el cliente compró una reserva de FREETOUR (es/en/pt/fr/de/it).
-- `language` es el idioma del tour. Solo agrega una columna que admite NULL: las reservas de antes quedan en NULL.
ALTER TABLE "FreetourBooking" ADD COLUMN "purchaseLanguage" TEXT;
