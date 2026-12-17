-- REQ-11033 / REQ-11427 (cron de traducciones; el folio propio se asigna el 21-12-2026, tras el congelamiento de folios).
-- Agrega a "TourTranslation" la huella del español del que salió cada traducción automática:
--   "srcHash" TEXT — FNV-1a del title/brief/description en español (src/traducciones/lib/tangol.ts, huellaTour).
-- La escribe SOLO el cron /api/cron/traducciones en filas en/pt/de/fr/it de tours de Tangol. Si el español cambia, la
-- huella deja de coincidir y el cron vuelve a traducir. Una fila sin huella (todas las que existen hoy: español de
-- todos los proveedores y los 6 idiomas de FREETOUR) no la toca nunca el cron (el UPSERT exige "srcHash" IS NOT NULL).
-- Solo agrega una columna con NULL por omisión: no toca filas, índices ni otras tablas.
--
-- NO se declara en prisma/schema.prisma (mismo criterio que la 0031, 0032 y 0047): la lee y escribe el cron con SQL
-- aparte y, si no existe, el cron se salta la parte de Tangol (pragma_table_info). El orden entre esta migración y el
-- código no rompe nada.
--
-- ADD COLUMN no es idempotente en SQLite: el registro de migraciones de wrangler la corre una sola vez.
--
-- Plan de regreso: dejar de escribirla (quitar «traducir-tours» de LOCALE_URLS_ENABLED o revertir el PR). Para quitarla:
--   ALTER TABLE "TourTranslation" DROP COLUMN "srcHash";
-- Las filas traducidas por el cron se quitarían con (solo con OK del PO: borra datos):
--   DELETE FROM "TourTranslation" WHERE "srcHash" IS NOT NULL;

ALTER TABLE "TourTranslation" ADD COLUMN "srcHash" TEXT;
