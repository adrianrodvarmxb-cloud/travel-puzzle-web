import { describe, it, expect } from "vitest";
import { buildPaymentLinkEmail, montoConMoneda } from "./email";

const base = { ref: "SOL-1", tripTitle: "Perito Moreno", firstName: "Ana", kind: "total" as const, centavos: 353000, logoUrl: "https://x/logo.png" };

describe("REQ-11458: correos de pago con pesos cobrados y la moneda del proveedor", () => {
  it("REQ-11458: USD/EUR → «MXN $3,530 (Equivale a $190 USD)»; MXN o sin dato, solo pesos", () => {
    expect(montoConMoneda({ centavos: 353000, original: { amount: 190, currency: "USD" } })).toMatch(/^MXN \$3,530 \(Equivale a \$190 USD\)$/);
    expect(montoConMoneda({ centavos: 353000, original: { amount: 3530, currency: "MXN" } })).toBe("MXN $3,530");
    expect(montoConMoneda({ centavos: 353000 })).toBe("MXN $3,530");
  });
  it("REQ-11458: el correo del enlace de pago lo dice en el resumen", () => {
    const m = buildPaymentLinkEmail({ ...base, original: { amount: 84, currency: "EUR" } }, "https://pay");
    expect(m.text).toMatch(/Monto: MXN \$3,530 \(Equivale a €84 EUR\)/);
  });
});
