-- REQ-11454: el sello de los viajes (MAX de updatedAt) lee 1 fila en vez de recorrer la tabla (373). Solo agrega un índice.
-- Plan de regreso: DROP INDEX "Trip_updatedAt_idx" (el código funciona igual sin él, leyendo la tabla).
CREATE INDEX IF NOT EXISTS "Trip_updatedAt_idx" ON "Trip"("updatedAt");
