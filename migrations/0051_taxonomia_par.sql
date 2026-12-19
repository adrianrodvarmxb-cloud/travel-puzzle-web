-- REQ-11594 (regla REQ-10698; PO 18-12-2026): la categoría que Adri elige por WhatsApp para un tipo nuevo de proveedor.
-- Tabla nueva "TaxonomiaPar": una fila por proveedor y par de códigos (`TYPE|SUB` en Tangol). "categoriaId" NULL con
-- "nueva" = 1: pidió categoría nueva (sigue en la red de seguridad hasta darla de alta en el diccionario). La escribe solo
-- /api/proveedores/borradores/aprobar (firma del puente de Mila); la lee el sync de Tangol desde su export de solo lectura.
-- No toca filas, índices ni otras tablas. NO se declara en prisma/schema.prisma (mismo criterio que la 0049 y la 0050).
--
-- Plan de regreso: revertir el PR (el sync deja de leerla y la ruta de escribirla). Para quitar la tabla (solo con OK del
-- PO: borra datos):
--   DROP TABLE "TaxonomiaPar";

CREATE TABLE IF NOT EXISTS "TaxonomiaPar" (
  "proveedor"   TEXT NOT NULL,
  "clave"       TEXT NOT NULL,
  "categoriaId" TEXT,
  "nueva"       INTEGER NOT NULL DEFAULT 0,
  "decididoAt"  TEXT NOT NULL,
  PRIMARY KEY ("proveedor", "clave")
);
