-- REQ-11695 (reemplaza REQ-11685; Adri, 20-12-2026, firma del plan con la opción «2»: esta migración espera su OK aparte).
-- Cambio de tarifa con el mismo margen del producto, sin anexo de netos (REQ-10533). Solo agrega columnas a
-- "TarifaAviso"; no borra ni cambia filas ni otras tablas. Los netos siguen solo en D1 (privada), nunca en el repo.
-- Plan de regreso: las columnas nuevas quedan en NULL y el código anterior las ignora; punto de Time Travel de D1.
ALTER TABLE "TarifaAviso" ADD COLUMN "tripId" TEXT;         -- viaje del sitio que eligió el PO en /admin/tarifas
ALTER TABLE "TarifaAviso" ADD COLUMN "optionId" TEXT;       -- opción de ese viaje
ALTER TABLE "TarifaAviso" ADD COLUMN "conceptos" TEXT;      -- JSON: precios que nombra el aviso (adulto, niño, infante, temporada, extra)
ALTER TABLE "TarifaAviso" ADD COLUMN "precios" TEXT;        -- JSON: precio público antes → después, guardado al confirmar
ALTER TABLE "TarifaAviso" ADD COLUMN "pidioConcepto" TEXT;  -- cuándo Mila preguntó a qué precio aplica el monto
