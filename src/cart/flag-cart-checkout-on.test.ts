// REQ-11701: cobro del carrito encendido en real (PO, tarjeta «Sí, encender», 24-12-2026 17:39 UTC). Hoy solo cobra
// Fantástica China: los demás no tienen alta para cobrar o no piden y cobran solos (`Proveedor.cobroAuto`).
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { expandirWrangler } from "@/site/lib/banderas";
import { permite } from "@/proveedores/lib/publicacion";

describe("REQ-11701: cobro del carrito encendido", () => {
  it("REQ-11701: CART_CHECKOUT_ON vale \"true\" y Fantástica China tiene alta para cobrar", () => {
    expect(expandirWrangler(readFileSync("wrangler.jsonc", "utf8"))).toMatch(/"CART_CHECKOUT_ON":\s*"true"/);
    expect(permite("fantastica-china", "cobrar")).toBe(true);
    expect(permite("freetour", "cobrar")).toBe(false);
  });
});
