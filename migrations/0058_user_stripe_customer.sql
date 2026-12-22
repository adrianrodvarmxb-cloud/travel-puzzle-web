-- REQ-11701 (PR 3b del cobro del carrito, plan firmado docs/plan-cobro-carrito-2026-12-20.md): el cliente de Stripe de la
-- cuenta, para rellenar su tarjeta guardada (solo con sesión iniciada). Columna nueva y opcional: no toca filas existentes.
-- Plan de regreso: la columna queda vacía y sin uso si se revierte el código (SQLite no la borra sin reconstruir la tabla).
ALTER TABLE "User" ADD COLUMN "stripeCustomerId" TEXT;
CREATE UNIQUE INDEX "User_stripeCustomerId_key" ON "User"("stripeCustomerId");
