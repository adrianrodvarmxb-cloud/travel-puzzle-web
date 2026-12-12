-- REQ-11253 (plan REQ-11153, gates A y B firmados por el PO el 11-12-2026): reserva bajo solicitud con proveedores sin API.
-- Solo agrega columnas a "Proveedor" (la 0027 ya está aplicada, por eso no se toca) y crea la tabla "ReservaSolicitud".
-- Todo nace apagado: reservaModo = 'apagado' y cobroAuto = 0 en todos los proveedores; nadie lee ni escribe esto hasta el PR 3.
-- Sin netos, comisiones ni cuentas (el repo es público). Se aplica con OK del PO, sola en su deploy, con punto de regreso de D1.
-- Plan de regreso: las columnas y la tabla pueden quedarse vacías; con reservaModo = 'apagado' nada las usa.

ALTER TABLE "Proveedor" ADD COLUMN "correoReservas" TEXT;                                   -- a quién se pide la reserva
ALTER TABLE "Proveedor" ADD COLUMN "correoGrupos" TEXT;                                     -- JSON {desde, correo}: buzón de grupos (Destino Colombia 21+)
ALTER TABLE "Proveedor" ADD COLUMN "copiasReservas" TEXT NOT NULL DEFAULT '[]';             -- JSON: copias del proveedor (Jordan sales4@)
ALTER TABLE "Proveedor" ADD COLUMN "datosObligatorios" TEXT NOT NULL DEFAULT '[]';          -- JSON: datos que pide su convenio
ALTER TABLE "Proveedor" ADD COLUMN "plazoHoras" INTEGER;                                    -- plazo del convenio; NULL = 24 h (gate A)
ALTER TABLE "Proveedor" ADD COLUMN "canalReserva" TEXT CHECK ("canalReserva" IS NULL OR "canalReserva" IN ('correo','portal','api'));
ALTER TABLE "Proveedor" ADD COLUMN "reservaModo" TEXT NOT NULL DEFAULT 'apagado' CHECK ("reservaModo" IN ('apagado','aprobacion','directo'));
ALTER TABLE "Proveedor" ADD COLUMN "aprobadasPrevias" INTEGER NOT NULL DEFAULT 0;           -- gate B: las 3 primeras salen con «sí» del PO
ALTER TABLE "Proveedor" ADD COLUMN "cobroAuto" INTEGER NOT NULL DEFAULT 0 CHECK ("cobroAuto" IN (0,1)); -- gate C sin firmar: apagado
-- REQ-11290: la solicitud sale como Adri escribe a cada proveedor (método de seguimiento, sección 3 «Formatos»).
-- El idioma es el de "Proveedor"."idioma" (0027); aquí solo a quién se saluda, con qué saludo exacto y si se le habla de tú o de usted.
ALTER TABLE "Proveedor" ADD COLUMN "contactoReservas" TEXT;                                 -- nombre de la persona a quien va (Priya, Amandine…)
ALTER TABLE "Proveedor" ADD COLUMN "saludo" TEXT;                                           -- saludo exacto («Estimada Amandine:», «Dear Priya,»); NULL = genérico formal
ALTER TABLE "Proveedor" ADD COLUMN "trato" TEXT NOT NULL DEFAULT 'usted' CHECK ("trato" IN ('tu','usted'));
-- REQ-11303 (regla del PO, 11-12-2026): de dónde sale la config (convenio firmado > correo acordado > términos) y los términos
-- de cancelación, cambios y pago según esa fuente. Sin fuente válida la config no vale y no se pide nada (lib/config.ts).
ALTER TABLE "Proveedor" ADD COLUMN "fuenteReserva" TEXT CHECK ("fuenteReserva" IS NULL OR json_valid("fuenteReserva"));     -- JSON {tipo, referencia, fecha, canal, correos, sinFuente}
ALTER TABLE "Proveedor" ADD COLUMN "terminosReserva" TEXT CHECK ("terminosReserva" IS NULL OR json_valid("terminosReserva")); -- JSON {cancelacion, cambios, pago}

CREATE TABLE IF NOT EXISTS "ReservaSolicitud" (
  "id"                    TEXT PRIMARY KEY,
  "ref"                   TEXT NOT NULL,                        -- folio del TripRequest
  "proveedorId"           TEXT NOT NULL REFERENCES "Proveedor"("id"),
  "estado"                TEXT NOT NULL DEFAULT 'pendiente_aprobacion'
                          CHECK ("estado" IN ('pendiente_aprobacion','enviada','recordada','confirmada','rechazada','vencida','revision')),
  "messageId"             TEXT,                                 -- Message-ID del correo, para leer la respuesta en el mismo hilo
  "tokenHash"             TEXT,                                 -- hash del enlace vigente; se borra al usarlo (un solo uso)
  "enviadaAt"             TEXT,
  "corteAt"               TEXT,                                 -- ISO UTC: límite para confirmar (lib/plazo.ts)
  "recordatorios"         INTEGER NOT NULL DEFAULT 0,
  "confirmacionProveedor" TEXT,                                 -- número de confirmación del proveedor (obligatorio para confirmar)
  "confirmadoPor"         TEXT,                                 -- nombre de quien confirma
  "detalle"               TEXT NOT NULL DEFAULT '{}',           -- JSON: fecha, hora, personas, punto de encuentro (sin montos)
  "createdAt"             TEXT NOT NULL,
  "updatedAt"             TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS "ReservaSolicitud_ref" ON "ReservaSolicitud" ("ref");
CREATE INDEX IF NOT EXISTS "ReservaSolicitud_estado" ON "ReservaSolicitud" ("estado", "corteAt");
