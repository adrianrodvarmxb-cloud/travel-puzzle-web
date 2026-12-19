-- REQ-11673 (cita REQ-11539; Adri, tarjeta 19-12-2026 04:24 UTC: «Sí, con migración»): la lista de espera acepta los
-- 6 idiomas del sitio para que su aviso salga en el idioma del cliente. SQLite no cambia un CHECK en su lugar: se
-- reconstruye la tabla con las mismas columnas, se copian todas las filas y se vuelven a crear sus índices.
-- Plan de regreso: punto de Time Travel que anota migracion-una.yml antes de escribir.

CREATE TABLE "WaitlistEntry_new" (
  "id"         TEXT PRIMARY KEY,
  "proveedor"  TEXT NOT NULL CHECK ("proveedor" IN ('freetour','octo','tangol','propio')),
  "producto"   TEXT NOT NULL,                          -- id del evento o producto en ese proveedor
  "fecha"      TEXT NOT NULL CHECK ("fecha" GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'), -- local del destino
  "hora"       TEXT CHECK ("hora" IS NULL OR "hora" GLOB '[0-2][0-9]:[0-5][0-9]'),
  "titulo"     TEXT NOT NULL,                          -- nombre del tour para el aviso
  "idioma"     TEXT NOT NULL DEFAULT 'es' CHECK ("idioma" IN ('es','en','pt','fr','de','it')),
  "adultos"    INTEGER NOT NULL CHECK ("adultos" BETWEEN 1 AND 20),
  "menores"    INTEGER NOT NULL DEFAULT 0 CHECK ("menores" BETWEEN 0 AND 20),
  "nombre"     TEXT NOT NULL,
  "email"      TEXT,
  "whatsapp"   TEXT CHECK ("whatsapp" IS NULL OR "whatsapp" GLOB '[0-9]*'), -- solo dígitos con lada; NULL = no aceptó WhatsApp
  "estado"     TEXT NOT NULL DEFAULT 'waiting' CHECK ("estado" IN ('waiting','offered','expired','paid','cancelled')),
  "expiresAt"  TEXT,                                   -- ISO UTC: fin de las 2 h para pagar cuando está 'offered'
  "tokenHash"  TEXT,                                   -- hash del enlace de la oferta vigente (nunca el token)
  "bajaHash"   TEXT,                                   -- hash del enlace «ya no me avises»
  "ofertas"    INTEGER NOT NULL DEFAULT 0,             -- cuántas veces se le ofreció lugar
  "avisos"     TEXT NOT NULL DEFAULT '[]' CHECK (json_valid("avisos")), -- JSON: [{canal, resultado, at}]
  "extra"      TEXT NOT NULL DEFAULT '{}' CHECK (json_valid("extra")),   -- JSON del proveedor para volver a la reserva (idioma del tour, id del tour)
  "createdAt"  TEXT NOT NULL,
  "updatedAt"  TEXT NOT NULL,
  CHECK ("email" IS NOT NULL OR "whatsapp" IS NOT NULL)
);

INSERT INTO "WaitlistEntry_new" ("id","proveedor","producto","fecha","hora","titulo","idioma","adultos","menores","nombre","email","whatsapp","estado","expiresAt","tokenHash","bajaHash","ofertas","avisos","extra","createdAt","updatedAt")
  SELECT "id","proveedor","producto","fecha","hora","titulo","idioma","adultos","menores","nombre","email","whatsapp","estado","expiresAt","tokenHash","bajaHash","ofertas","avisos","extra","createdAt","updatedAt" FROM "WaitlistEntry";

DROP TABLE "WaitlistEntry";
ALTER TABLE "WaitlistEntry_new" RENAME TO "WaitlistEntry";

CREATE INDEX IF NOT EXISTS "WaitlistEntry_ronda" ON "WaitlistEntry" ("estado", "proveedor", "producto", "fecha");
CREATE INDEX IF NOT EXISTS "WaitlistEntry_token" ON "WaitlistEntry" ("tokenHash");
CREATE INDEX IF NOT EXISTS "WaitlistEntry_baja" ON "WaitlistEntry" ("bajaHash");
-- Una persona (correo) no se anota dos veces en la misma fecha mientras siga esperando o tenga oferta vigente.
CREATE UNIQUE INDEX IF NOT EXISTS "WaitlistEntry_unica" ON "WaitlistEntry"
  ("proveedor", "producto", "fecha", COALESCE("hora", ''), lower("email"))
  WHERE "estado" IN ('waiting','offered') AND "email" IS NOT NULL;
