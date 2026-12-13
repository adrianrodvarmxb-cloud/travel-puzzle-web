-- REQ-11407 (REQ-11165, PR 2 de 4; definición del PO del 10-12-2026, REQ-10645): tabla de la lista de espera.
-- Una fila por persona anotada en una fecha agotada (proveedor + producto + fecha [+ hora]). Solo datos de contacto
-- del cliente que él mismo dejó; sin montos, netos ni cuentas (el repo es público).
-- Nace vacía y nadie la lee ni la escribe hasta el PR 3 (formulario tras su bandera, apagada).
-- Plan de regreso: la tabla puede quedarse vacía; con la bandera apagada nada la usa. Punto de regreso de D1 al aplicarla.

CREATE TABLE IF NOT EXISTS "WaitlistEntry" (
  "id"         TEXT PRIMARY KEY,
  "proveedor"  TEXT NOT NULL CHECK ("proveedor" IN ('freetour','octo','tangol','propio')),
  "producto"   TEXT NOT NULL,                          -- id del evento o producto en ese proveedor
  "fecha"      TEXT NOT NULL CHECK ("fecha" GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'), -- local del destino
  "hora"       TEXT CHECK ("hora" IS NULL OR "hora" GLOB '[0-2][0-9]:[0-5][0-9]'),
  "titulo"     TEXT NOT NULL,                          -- nombre del tour para el aviso
  "idioma"     TEXT NOT NULL DEFAULT 'es' CHECK ("idioma" IN ('es','en')),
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
CREATE INDEX IF NOT EXISTS "WaitlistEntry_ronda" ON "WaitlistEntry" ("estado", "proveedor", "producto", "fecha");
CREATE INDEX IF NOT EXISTS "WaitlistEntry_token" ON "WaitlistEntry" ("tokenHash");
CREATE INDEX IF NOT EXISTS "WaitlistEntry_baja" ON "WaitlistEntry" ("bajaHash");
-- Una persona (correo) no se anota dos veces en la misma fecha mientras siga esperando o tenga oferta vigente.
CREATE UNIQUE INDEX IF NOT EXISTS "WaitlistEntry_unica" ON "WaitlistEntry"
  ("proveedor", "producto", "fecha", COALESCE("hora", ''), lower("email"))
  WHERE "estado" IN ('waiting','offered') AND "email" IS NOT NULL;
