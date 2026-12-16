-- REQ-11286 (PO, 11 dic 2026: «recordar el martes 15 dic, solo si para entonces no han contestado»): recordatorio con fecha
-- por proveedor. Solo agrega dos columnas a "Proveedor" (la 0027 ya está aplicada, por eso no se toca).
-- "recordarEl": día AAAA-MM-DD en que la revisión diaria deja el borrador del recordatorio en la bandeja (nunca envía sola);
-- NULL = sin recordatorio con fecha (todo sigue igual que hoy). "recordarMotivo": nota interna para el PO; también guarda
-- por qué se quitó («contestó», «borrador …», «quitado por el PO»).
-- Se aplica con OK del PO, sola en su deploy, con punto de regreso de D1. Plan de regreso: las columnas pueden quedarse
-- vacías (NULL / ''); el código las trata como ausentes.

ALTER TABLE "Proveedor" ADD COLUMN "recordarEl" TEXT;
ALTER TABLE "Proveedor" ADD COLUMN "recordarMotivo" TEXT NOT NULL DEFAULT '';
