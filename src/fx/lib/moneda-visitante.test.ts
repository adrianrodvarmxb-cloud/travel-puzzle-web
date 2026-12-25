import { describe, expect, it } from "vitest";
import { cobroEnPesos, lineaProveedor, monedaVisitante, textoEnMonedaVisitante } from "./moneda-visitante";

// REQ-11458 (PO, 17-12-2026: «el cliente siempre vea el costo del proveedor en la moneda que lo cobre, y el costo en su
// moneda agregando el 3 %»; paso 2 = tarjetas, carrito y «Otras experiencias»). Folio de la regla global; el propio se
// asigna el 21-12-2026 (congelamiento).
const fx = { base: "MXN", date: "2026-12-17", rates: { USD: 1 / 18, EUR: 1 / 20.5, GBP: 1 / 24 } };

describe("REQ-11458: moneda del visitante en tarjetas y carrito (conversión en el navegador)", () => {
  it("REQ-11458: México, país desconocido o sin tasa → null (se queda el texto del servidor en pesos)", () => {
    expect(monedaVisitante("MX", fx)).toBeNull();
    expect(monedaVisitante(null, fx)).toBeNull();
    expect(monedaVisitante("BR", fx)).toBeNull();
    expect(monedaVisitante("US", null)).toBeNull();
  });
  it("REQ-11458: España → EUR con su tasa por peso", () => {
    expect(monedaVisitante("ES", fx)).toEqual({ code: "EUR", perMxn: 1 / 20.5 });
  });
  it("REQ-11458: «Desde MXN $1,849» → «Desde EUR €91» (hacia arriba; los pesos ya traen el 3 %)", () => {
    expect(textoEnMonedaVisitante("Desde MXN $1,849", { code: "EUR", perMxn: 1 / 20.5 })).toBe("Desde EUR €91");
  });
  it("REQ-11458: decimales, varios montos y FREETOUR «aprox. MXN $642» → «aprox. USD $36»", () => {
    expect(textoEnMonedaVisitante("MXN $1,849.50 por persona", { code: "USD", perMxn: 1 / 18 })).toBe("USD $103 por persona");
    expect(textoEnMonedaVisitante("aprox. MXN $642", { code: "USD", perMxn: 1 / 18 })).toBe("aprox. USD $36");
  });
  it("REQ-11458: sin moneda del visitante o sin pesos en el texto, no cambia", () => {
    expect(textoEnMonedaVisitante("Desde MXN $1,849", null)).toBe("Desde MXN $1,849");
    expect(textoEnMonedaVisitante("Desde EUR €30", { code: "USD", perMxn: 1 / 18 })).toBe("Desde EUR €30");
    expect(textoEnMonedaVisitante("Free tour", { code: "USD", perMxn: 1 / 18 })).toBe("Free tour");
  });
  it("REQ-11458: la línea del proveedor se queda; con la misma moneda pasa a «€84 EUR + 3 % de tipo de cambio»", () => {
    const eur = { code: "EUR", perMxn: 1 / 20.5 };
    expect(lineaProveedor("Equivale a $98 USD", "Desde MXN $1,849", eur, "es")).toBe("Equivale a $98 USD");
    expect(lineaProveedor("Equivale a €84 EUR", "Desde MXN $1,849", eur, "es")).toBe("€84 EUR + 3 % de tipo de cambio");
    expect(lineaProveedor("Entspricht €84 EUR", "MXN $1,849", eur, "de")).toBe("€84 EUR + 3 % Wechselkurs");
    expect(lineaProveedor("Équivaut à €84 EUR", "MXN $1,849", eur, "fr")).toBe("€84 EUR + 3 % de taux de change");
    expect(lineaProveedor("Equivale a €84 EUR", "Desde MXN $1,849", null, "es")).toBe("Equivale a €84 EUR");
  });
  it("REQ-11458: una línea que no es de la moneda del proveedor también se convierte («aprox. MXN»)", () => {
    expect(lineaProveedor("aprox. MXN $642", "Desde EUR €30", { code: "USD", perMxn: 1 / 18 }, "es")).toBe("aprox. USD $36");
  });
});

describe("REQ-11837: el total del carrito dice siempre los pesos que se cobran", () => {
  const usd = { code: "USD", perMxn: 1 / 18 };
  it("REQ-11837: con el total en otra moneda sale «Se cobra en pesos: MXN $…», en el idioma", () => {
    expect(cobroEnPesos("MXN $1,817", usd, "es")).toBe("Se cobra en pesos: MXN $1,817");
    expect(cobroEnPesos("MXN $1,817", usd, "en")).toBe("Charged in Mexican pesos: MXN $1,817");
    expect(cobroEnPesos("MXN $4,500 + EUR €40", usd, "es")).toBe("Se cobra en pesos: MXN $4,500");
  });
  it("REQ-11837: si una parte la cobra su operador en euros, no dice «se cobra»: solo los pesos aproximados", () => {
    expect(cobroEnPesos("MXN $5,300", usd, "es", "aprox.")).toBe("MXN $5,300 aprox.");
  });
  it("REQ-11837: el visitante de México ya ve pesos, y sin pesos no hay línea", () => {
    expect(cobroEnPesos("MXN $1,817", null, "es")).toBe("");
    expect(cobroEnPesos("USD $98", usd, "es")).toBe("");
  });
});
