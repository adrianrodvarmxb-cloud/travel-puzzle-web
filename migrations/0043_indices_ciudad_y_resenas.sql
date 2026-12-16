-- REQ-11394: presupuesto de filas leídas de D1 (REQ-11109, run 48901935439, 12-12-2026). Solo agrega índices (no toca datos).
-- 1) «Otras experiencias en la ciudad» (toursInCity, src/ficha/others.ts) usaba Tour_isActive_reviewsNumber_idx (isActive=?)
--    y recorría los 6–7 mil tours activos en cada ficha (~18 mil veces al día, ~325 M filas). Con (cityId, isActive,
--    reviewsNumber) busca la ciudad y lee sus tours ya ordenados por reseñas.
-- 2) Frases de 5 ★ de una lista de tours (listFiveStarForTours, src/reviews/repository.ts) usaba Review_rate_addedAt_idx
--    (rate=?) y recorría todas las reseñas de 5 ★ (78–120 mil filas por ejecución, ~210 M). Con (tourExternalId, rate,
--    addedAt) lee solo las reseñas de 5 ★ de esos tours.
-- Regreso: DROP INDEX IF EXISTS "Tour_cityId_isActive_reviewsNumber_idx"; DROP INDEX IF EXISTS "Review_tourExternalId_rate_addedAt_idx";
CREATE INDEX IF NOT EXISTS "Tour_cityId_isActive_reviewsNumber_idx" ON "Tour"("cityId", "isActive", "reviewsNumber");
CREATE INDEX IF NOT EXISTS "Review_tourExternalId_rate_addedAt_idx" ON "Review"("tourExternalId", "rate", "addedAt");
