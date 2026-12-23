-- REQ-10684, REQ-10678 (plan firmado REQ-10886, PR 2). Cambios de proveedores sin API: cada cambio de la lista diaria, con
-- su origen, el precio anterior para regresar en un paso y su bitácora. Solo crea tablas nuevas; con
-- PROVEEDORES_CAMBIOS_ON="false" nadie las lee ni las escribe. Los netos viven solo en D1 (privada), nunca en el repo.
-- Plan de regreso: apagar la bandera; las tablas pueden quedarse vacías. Punto de Time Travel de D1 antes de aplicar.
CREATE TABLE IF NOT EXISTS "ProveedorCambio" (
  "id"            TEXT PRIMARY KEY,                -- id del cambio en la lista (un cambio entra una sola vez)
  "numero"        INTEGER NOT NULL UNIQUE,         -- código C-<numero>
  "proveedorId"   TEXT NOT NULL REFERENCES "Proveedor"("id"),
  "tipo"          TEXT NOT NULL CHECK ("tipo" IN ('precio','descripcion','programa','vigencia','condiciones','disponibilidad')),
  "producto"      TEXT NOT NULL,                   -- como lo nombra el proveedor
  "texto"         TEXT NOT NULL DEFAULT '',        -- lo que cambia, si no es precio
  "concepto"      TEXT,                            -- adulto | nino | infante | temporada | extra
  "nombre"        TEXT,                            -- la temporada o el extra
  "netoAntes"     REAL,
  "netoNuevo"     REAL,
  "moneda"        TEXT,
  "desde"         TEXT,                            -- desde cuándo rige
  "estado"        TEXT NOT NULL CHECK ("estado" IN ('propuesta','por_autorizar','por_aplicar','aplicado','revertido','descartado')),
  "motivo"        TEXT NOT NULL DEFAULT '',
  "tripId"        TEXT,
  "optionId"      TEXT,
  "precios"       TEXT,                            -- JSON: precio público antes → después; con él se revierte
  "autorizadoPor" TEXT,
  "aplicadoEn"    TEXT,
  "avisoPendiente" TEXT,                           -- texto por avisar a Adri y Claudia; NULL cuando ya salió
  "origen"        TEXT NOT NULL,                   -- JSON: archivo, fecha, hash de la lista y correo o adjunto del proveedor
  "createdAt"     TEXT NOT NULL,
  "updatedAt"     TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS "ProveedorCambio_estado" ON "ProveedorCambio" ("estado");
CREATE INDEX IF NOT EXISTS "ProveedorCambio_proveedor" ON "ProveedorCambio" ("proveedorId");

-- REQ-10678 (ISO/IEC 27001): quién hizo qué y cuándo. Solo se agrega. «ignorado» no tiene fila en ProveedorCambio.
CREATE TABLE IF NOT EXISTS "ProveedorCambioBitacora" (
  "id"        TEXT PRIMARY KEY,
  "cambioId"  TEXT NOT NULL,
  "accion"    TEXT NOT NULL,                       -- recibido | ignorado | autorizado | aplicado | revertido | detenido
  "quien"     TEXT NOT NULL,
  "detalle"   TEXT NOT NULL DEFAULT '',
  "fecha"     TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS "ProveedorCambioBitacora_cambio" ON "ProveedorCambioBitacora" ("cambioId", "fecha");
