-- REQ-11410 (cita REQ-10646, ola 8; decisión del PO del 13-12-2026: texto de los referentes, el abogado lo revisa después).
-- Cuando una reserva lleva un menor, se guarda con ella la confirmación del padre, madre o tutor:
-- JSON {v, confirmed, at, lang, channel, text} con el texto exacto que vio el cliente. NULL = la reserva no lleva menor.
-- Solo agrega una columna que admite NULL: no toca filas existentes ni datos de clientes.
-- Plan de regreso: la columna puede quedarse; si se revierte el código, nadie la lee ni la escribe.
ALTER TABLE "TripRequest" ADD COLUMN "minorGuardian" TEXT;
