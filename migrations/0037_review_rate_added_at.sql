-- REQ-11127: reseñas de 5 ★ del inicio (listRecentFiveStar) leían 220,587 filas por ejecución, 92 M al día
-- (wrangler d1 insights, 6-12-2026). Con «rate = 5» este índice entrega las filas ya ordenadas por fecha.
-- Regreso: DROP INDEX IF EXISTS "Review_rate_addedAt_idx";
CREATE INDEX IF NOT EXISTS "Review_rate_addedAt_idx" ON "Review"("rate", "addedAt");
