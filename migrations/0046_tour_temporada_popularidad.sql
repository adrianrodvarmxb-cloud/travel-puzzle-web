-- REQ-11433 (cita REQ-10598, decisión 20 de la ficha única firmada por el PO el 14 nov 2026: «A: guardarlos en la misma
-- vuelta que las opciones»; gate 14 «A: guardar la denominación original completa, sin mostrarla»).
-- Agrega a "Tour" lo que el detalle de Tangol (GetTourDetailsList) ya trae y hoy se descarta. Valores reales leídos el
-- 13-12-2026 (corrida de solo lectura 49181158841, 357 tours de 8 países, REQ-11432):
--   "seasonMonths"        TEXT    — meses del año en que opera, JSON con números 1–12 en orden («[7,8,9]»), de ListMonths
--                                   («07-2026,08-2026,09-2026»). NULL si el proveedor no los manda.
--   "providerPopularity"  INTEGER — Popularity del proveedor (0–52 en la muestra; 93 % en 0). Solo para ordenar por
--                                   dentro: nunca se muestra como etiqueta (REQ-10903).
--   "providerTypeDesc"    TEXT    — TypeDesc («Excursiones»): denominación original, no se muestra (gate 14).
--   "providerSubTypeDesc" TEXT    — SubTypeDesc («Clásicas»): denominación original, no se muestra (gate 14).
-- Genéricas: cualquier proveedor que traiga el dato las llena; los demás quedan en NULL.
-- Solo agrega columnas con NULL por omisión: no toca filas, índices ni otras tablas.
--
-- NO se declaran en prisma/schema.prisma (mismo criterio que la 0031 y la 0032): la ficha las lee con SQL aparte
-- (src/tours/practical-load.ts) y, si no existen, sigue sin ellas. El sync de Tangol solo las escribe cuando el export
-- de D1 confirma que existen (pragma_table_info), así que el orden entre esta migración y el código no rompe nada.
--
-- ADD COLUMN no es idempotente en SQLite: el registro de migraciones de wrangler la corre una sola vez.
--
-- Plan de regreso: basta con dejarlas de escribir y de leer (revertir el PR). Para quitarlas del todo:
--   ALTER TABLE "Tour" DROP COLUMN "providerSubTypeDesc";
--   ALTER TABLE "Tour" DROP COLUMN "providerTypeDesc";
--   ALTER TABLE "Tour" DROP COLUMN "providerPopularity";
--   ALTER TABLE "Tour" DROP COLUMN "seasonMonths";
-- No hay datos que recuperar: se vuelven a llenar con la siguiente corrida del sync.

ALTER TABLE "Tour" ADD COLUMN "seasonMonths" TEXT;
ALTER TABLE "Tour" ADD COLUMN "providerPopularity" INTEGER;
ALTER TABLE "Tour" ADD COLUMN "providerTypeDesc" TEXT;
ALTER TABLE "Tour" ADD COLUMN "providerSubTypeDesc" TEXT;
