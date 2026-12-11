-- REQ-11202 / REQ-11203: consentimiento de recomendaciones por correo y baja en un clic (decisión del PO del 10-12-2026,
-- «Sí, con consentimiento y baja»; dictamen legal del sitio L2/L7: registro de fecha, versión y método).
-- Una fila por correo, guardado como SHA-256 en minúsculas (`emailHash`, nunca el correo en claro). `token` es el de la
-- baja en un clic (base64url de 32 bytes). Solo crea una tabla nueva: no toca ninguna otra. Mientras
-- MARKETING_CONSENT_ENABLED esté apagada nadie escribe aquí, y sin la tabla el correo sale sin recomendaciones de
-- FREETOUR (falla cerrada).
-- Se aplica sola con el workflow «D1: aplicar una sola migración» (punto de regreso de Time Travel).
-- Regreso: DROP TABLE IF EXISTS "MarketingPreference";
CREATE TABLE IF NOT EXISTS "MarketingPreference" (
  "emailHash"      TEXT PRIMARY KEY CHECK (length("emailHash") = 64),
  "consentAt"      TEXT,
  "consentVersion" TEXT,
  "consentMethod"  TEXT,
  "optOutAt"       TEXT,
  "token"          TEXT NOT NULL UNIQUE CHECK (length("token") = 43),
  "updatedAt"      TEXT NOT NULL
);
