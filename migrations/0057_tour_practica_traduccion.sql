-- REQ-11704: «Incluye», «No incluye», punto de encuentro e información importante de los tours de Tangol en en/pt/de/fr/it.
-- Tabla nueva "TourPracticaTraduccion": una fila por tour e idioma, escrita SOLO por el cron de traducciones
-- (src/traducciones/cron.ts, palabra «traducir-tours»). Las listas van como JSON en texto. "srcHash" = huella del español
-- de las cuatro piezas (src/traducciones/lib/practica.ts). La lee la ficha de Tangol fuera del español por llave
-- primaria; si la tabla no existe o no hay fila, la ficha sigue con el español de siempre.
-- No toca filas, índices ni otras tablas. NO se declara en prisma/schema.prisma (criterio de la 0049). Número 0057: la
-- 0054 está en producción (REQ-11695), la 0055 se deja a otra rama abierta y la 0056 es de REQ-11702 (PR #1595).
--
-- Plan de regreso: revertir el PR del código (el cron deja de escribir y la ficha deja de leerla). Para quitar la tabla
-- (solo con OK del PO: borra datos):
--   DROP TABLE "TourPracticaTraduccion";

CREATE TABLE IF NOT EXISTS "TourPracticaTraduccion" (
  "tourId"        TEXT NOT NULL,
  "language"      TEXT NOT NULL,
  "includes"      TEXT NOT NULL,
  "excludes"      TEXT NOT NULL,
  "meetingPoint"  TEXT,
  "providerNotes" TEXT,
  "srcHash"       TEXT NOT NULL,
  "updatedAt"     TEXT NOT NULL,
  PRIMARY KEY ("tourId", "language")
);
