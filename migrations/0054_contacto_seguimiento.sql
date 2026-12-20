-- REQ-11690 (plan firmado por Adri el 20-12-2026 05:05 UTC, «1»; frente #1560): quien manda /contacto o /asesores queda
-- guardado para el único recordatorio de Mila a las 48 h (REQ-11691), salvo que abra el WhatsApp antes (REQ-11692).
-- Solo lo necesario: correo, idioma, tipo y tema (nada de lo que escribió). La fila se borra a los 30 días de creada.
-- Plan de regreso: DROP TABLE "ContactoSeguimiento" (no la lee nada más); punto de Time Travel de migracion-una.yml.

CREATE TABLE "ContactoSeguimiento" (
  "id"             TEXT PRIMARY KEY CHECK (length("id") = 32 AND "id" NOT GLOB '*[^0-9a-f]*'), -- código oculto del botón
  "email"          TEXT NOT NULL,
  "idioma"         TEXT NOT NULL DEFAULT 'es' CHECK ("idioma" IN ('es','en')),
  "tipo"           TEXT NOT NULL CHECK ("tipo" IN ('contacto','asesor')),
  "tema"           TEXT CHECK ("tema" IS NULL OR "tema" IN ('viaje','reserva','otro')),
  "createdAt"      TEXT NOT NULL,                    -- ISO UTC
  "inicioAt"       TEXT,                             -- ISO UTC: Mila avisó que la persona abrió el WhatsApp
  "recordatorioAt" TEXT                              -- ISO UTC: ya salió el único recordatorio
);
CREATE INDEX "ContactoSeguimiento_pendientes" ON "ContactoSeguimiento" ("recordatorioAt", "inicioAt", "createdAt");
