-- REQ-11702 (ola 1 de REQ-11688): descripción larga propia de cada ficha, en es/en/pt/fr/de/it, escrita con las reseñas.
-- Tabla nueva "TourDescripcionLarga": una fila por tour e idioma, escrita SOLO por el cron /api/cron/descripciones-largas
-- (Workers AI, src/seo/descripcion-larga-cron.ts, PR #1594). "text" vacío = se intentó y no pasó las reglas (la ficha
-- sigue con la descripción del proveedor). "srcHash" = huella de los datos y reseñas que se usaron.
-- Número 0056: la 0054 ya está aplicada en producción (REQ-11695, recálculo de tarifas) y la 0055 se deja a otra rama abierta que también usaba la 0054.
-- La lee la ficha por llave primaria, solo con «descripciones-largas» en LOCALE_URLS_ENABLED; si la tabla no existe, la
-- ficha sigue como hoy. No toca filas, índices ni otras tablas. NO se declara en prisma/schema.prisma (criterio de la 0049).
--
-- Plan de regreso: quitar «descripciones-largas» de LOCALE_URLS_ENABLED (el cron deja de escribir y la ficha deja de
-- leerla). Para quitar la tabla (solo con OK del PO: borra datos):
--   DROP TABLE "TourDescripcionLarga";

CREATE TABLE IF NOT EXISTS "TourDescripcionLarga" (
  "tourId"    TEXT NOT NULL,
  "language"  TEXT NOT NULL,
  "text"      TEXT NOT NULL,
  "srcHash"   TEXT NOT NULL,
  "updatedAt" TEXT NOT NULL,
  PRIMARY KEY ("tourId", "language")
);
