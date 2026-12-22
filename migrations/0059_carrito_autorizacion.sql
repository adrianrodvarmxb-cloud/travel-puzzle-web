-- REQ-11701 (dictamen de Consulta Legal 21-12-2026, condiciones 2, 4 y 5): autorización del viaje del carrito y el
-- estado de cobro de cada pieza. Tablas nuevas y vacías: no tocan filas existentes. Sin uso mientras CART_CHECKOUT_ON
-- esté en "false". Plan de regreso: las tablas quedan vacías y sin uso si se revierte el código.
CREATE TABLE IF NOT EXISTS "CarritoAutorizacion" (
  "folio" TEXT NOT NULL PRIMARY KEY,
  "cartId" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "userId" TEXT,
  "stripeCustomerId" TEXT NOT NULL,
  "setupSessionId" TEXT NOT NULL,
  "paymentMethod" TEXT,
  "ultimos4" TEXT,
  "textoVersion" TEXT NOT NULL,
  "idioma" TEXT NOT NULL,
  "lineas" TEXT NOT NULL,
  "totalMxn" REAL NOT NULL,
  "estado" TEXT NOT NULL DEFAULT 'pendiente',
  "autorizadaAt" DATETIME,
  "tarjetaQuitadaAt" DATETIME,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS "CarritoAutorizacion_setupSessionId_key" ON "CarritoAutorizacion"("setupSessionId");
CREATE INDEX IF NOT EXISTS "CarritoAutorizacion_cartId_idx" ON "CarritoAutorizacion"("cartId");

CREATE TABLE IF NOT EXISTS "CarritoCargo" (
  "folio" TEXT NOT NULL,
  "itemId" TEXT NOT NULL,
  "estado" TEXT NOT NULL DEFAULT 'pendiente',
  "montoMxn" REAL NOT NULL,
  "intentos" INTEGER NOT NULL DEFAULT 0,
  "paymentIntent" TEXT,
  "correoEnviadoAt" DATETIME,
  "cobradoAt" DATETIME,
  "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY ("folio", "itemId")
);
