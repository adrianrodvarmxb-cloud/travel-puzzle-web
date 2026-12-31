-- REQ-12446: respuesta del viajero a «¿Fuiste a tu tour?», una por reserva.
-- Solo agrega una tabla. Plan de regreso: DROP TABLE "AsistenciaTour".
CREATE TABLE IF NOT EXISTS "AsistenciaTour" (
  "refNumber" TEXT PRIMARY KEY,
  "asistio"   BOOLEAN NOT NULL,
  "motivo"    TEXT,
  "nota"      TEXT,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
