-- REQ-11519: description propia de cada ficha (la que lee Google), en es/en/pt/fr/de/it.
-- Tabla nueva "TourDescripcionPropia": una fila por tour e idioma, escrita SOLO por el cron /api/cron/descripciones
-- (Workers AI, src/seo/descripciones-cron.ts). "text" vacío = se intentó y no pasó las reglas (la ficha sigue con la
-- description de siempre). "srcHash" = huella de los datos y reseñas que se usaron (src/seo/lib/descripcion-propia.ts).
-- La lee generateMetadata de la ficha por llave primaria; si la tabla no existe, la ficha sigue como hoy.
-- No toca filas, índices ni otras tablas. NO se declara en prisma/schema.prisma (mismo criterio que la 0049).
--
-- Plan de regreso: quitar «descripciones-propias» de LOCALE_URLS_ENABLED (el cron deja de escribir) y revertir el PR
-- (la ficha deja de leerla). Para quitar la tabla (solo con OK del PO: borra datos):
--   DROP TABLE "TourDescripcionPropia";

CREATE TABLE IF NOT EXISTS "TourDescripcionPropia" (
  "tourId"    TEXT NOT NULL,
  "language"  TEXT NOT NULL,
  "text"      TEXT NOT NULL,
  "srcHash"   TEXT NOT NULL,
  "updatedAt" TEXT NOT NULL,
  PRIMARY KEY ("tourId", "language")
);
