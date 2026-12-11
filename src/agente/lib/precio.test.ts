// REQ-11206: Mila da los precios en pesos (MXN), como Viator y GetYourGuide en la moneda del cliente.
import { describe, it, expect } from "vitest";
import { precioAgente } from "./precio";
import { aTourAgente, type TourIndiceRow } from "./catalogo";

const rates = { USD: 18, EUR: 20.5, date: "10/12/2026" };

describe("REQ-11206: precio en MXN para Mila", () => {
  it("REQ-11206: EUR con tipo de cambio → pesos aprox. primero y la moneda de cobro al lado", () => {
    expect(precioAgente(25, "EUR", rates, "es")).toBe("MXN $513 aprox. por persona (se cobra en EUR €25)");
  });
  it("REQ-11206: MXN se queda igual; sin tipo de cambio, la moneda original", () => {
    expect(precioAgente(1431, "MXN", rates, "es")).toBe("MXN $1,431 por persona");
    expect(precioAgente(25, "EUR", null, "es")).toBe("EUR €25 por persona");
    expect(precioAgente(0, "EUR", rates, "es")).toBeNull();
  });
  it("REQ-11206: inglés", () => {
    expect(precioAgente(25, "USD", rates, "en")).toBe("MXN $450 approx. per person (charged in USD $25)");
  });
  it("REQ-11206: el tour del índice sale en pesos cuando hay tipo de cambio", () => {
    const r = { id: "1", slug: "piramides", providerId: "freetour", priceValue: 25, priceCurrency: "EUR", durationMinutes: 420, departureDates: [],
      title: "Pirámides", brief: "x", citySlug: "el-cairo", cityTranslations: { es: "El Cairo" }, countryIso2: "EG", countryTranslations: { es: "Egipto" } } as unknown as TourIndiceRow;
    expect(aTourAgente(r, "es", { freetour: true, rates })?.price).toBe("MXN $513 aprox. por persona (se cobra en EUR €25)");
  });
});
