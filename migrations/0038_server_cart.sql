-- REQ-11163 (decisión 24, ola 10, PR 2 de 4): carrito «Arma tu viaje» guardado en el servidor.
-- Una fila por carrito; las líneas van en JSON (tope 30, `MAX_LINES` de src/cart/lib/server-store.ts) y se validan
-- con Zod al leer: una línea mala se descarta, no tumba la página. `ownerHash` = SHA-256 de la cookie del dueño;
-- la cookie nunca se guarda en claro. Solo crea una tabla nueva: no toca ninguna otra. Sin CART_ADD_ENABLED nadie la usa.
-- Se aplica sola con el workflow «D1: aplicar una sola migración» (punto de regreso de Time Travel).
-- Regreso: DROP TABLE IF EXISTS "ServerCart"; (la tabla se puede quedar con la bandera apagada).
CREATE TABLE IF NOT EXISTS "ServerCart" (
  "id"        TEXT PRIMARY KEY,
  "ownerHash" TEXT NOT NULL CHECK (length("ownerHash") = 64),
  "lines"     TEXT NOT NULL DEFAULT '[]',
  "createdAt" TEXT NOT NULL,
  "updatedAt" TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS "ServerCart_updatedAt_idx" ON "ServerCart" ("updatedAt");
