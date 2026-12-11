-- REQ-11212 / REQ-11213 (PO, 11-12-2026 00:05 CDMX: «no se devuelve dinero de reembolso hasta que el proveedor lo devuelva,
-- y solo lo que devuelva»): una fila por solicitud con lo que pasa con el dinero del lado del proveedor. Sin fila = aún sin
-- pagarle. `estado`: sin_pagar | pagado | devolucion_pedida | devuelto | sin_devolucion. Montos en centavos MXN (lo que se le
-- reembolsa al cliente), nunca netos ni cuentas del proveedor. Solo crea una tabla nueva: no toca ninguna otra.
-- Se aplica sola con el workflow «D1: aplicar una sola migración» (punto de regreso de Time Travel).
-- Regreso: DROP TABLE IF EXISTS "ProviderSettlement"; (con la tabla vacía, todo se lee como «sin pagar»).
CREATE TABLE IF NOT EXISTS "ProviderSettlement" (
  "requestId"           TEXT PRIMARY KEY,
  "estado"              TEXT NOT NULL DEFAULT 'sin_pagar' CHECK ("estado" IN ('sin_pagar','pagado','devolucion_pedida','devuelto','sin_devolucion')),
  "pagadoEn"            TEXT,
  "devolucionPedidaEn"  TEXT,
  "devueltoCentavos"    INTEGER CHECK ("devueltoCentavos" IS NULL OR "devueltoCentavos" >= 0),
  "devueltoEn"          TEXT,
  "reembolsadoCentavos" INTEGER NOT NULL DEFAULT 0 CHECK ("reembolsadoCentavos" >= 0),
  "nota"                TEXT NOT NULL DEFAULT '',
  "updatedAt"           TEXT NOT NULL
);
