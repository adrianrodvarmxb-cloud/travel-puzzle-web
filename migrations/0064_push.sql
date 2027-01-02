-- REQ-12520: teléfonos que pidieron avisos de su reserva. Solo agrega una tabla.
-- Plan de regreso: DROP TABLE "PushSubscription".
CREATE TABLE IF NOT EXISTS "PushSubscription" (
  "endpoint"  TEXT PRIMARY KEY,
  "email"     TEXT NOT NULL,
  "lang"      TEXT NOT NULL,
  "url"       TEXT NOT NULL,
  "tipo"      TEXT NOT NULL DEFAULT 'recordatorio',
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "PushSubscription_email_idx" ON "PushSubscription" ("email");
