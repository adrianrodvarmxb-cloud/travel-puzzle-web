// REQ-11206 → REQ-11211: Mila da el mismo precio que el sitio y que Stripe (PO, 11 dic 2026, opción A).
import { describe, it, expect } from "vitest";
import { precioAgente, fichaEnPesosFinales } from "./precio";
import type { FichaModel } from "@/ficha/lib/model";
import { aTourAgente, type TourIndiceRow } from "./catalogo";
import { chargeAmount } from "@/payments/lib/checkout";

const rates = { USD: 18, EUR: 20.5, date: "10/12/2026" };
const fila = (providerId: string, priceValue: number, priceCurrency: string) => ({ id: "1", slug: "piramides", providerId, priceValue, priceCurrency, durationMinutes: 420, departureDates: [],
  title: "Pirámides", brief: "x", citySlug: "el-cairo", cityTranslations: { es: "El Cairo" }, countryIso2: "EG", countryTranslations: { es: "Egipto" } }) as unknown as TourIndiceRow;

describe("REQ-11211: precio para Mila igual al del sitio y al de Stripe", () => {
  it("REQ-11211: lo cobra Stripe (Tangol USD) → pesos finales con el 3 %, sin «aprox.»", () => {
    expect(precioAgente(98, "USD", rates, "es", { providerId: "tangol" })).toBe("MXN $1,817 por persona · Equivale a $98 USD"); // PO 16 dic: + moneda del proveedor
  });
  it("REQ-11211: el monto de Mila es exactamente el que cobra Stripe", () => {
    const pesos = (chargeAmount(98, "USD", rates, 3)?.centavos ?? 0) / 100;
    expect(precioAgente(98, "USD", rates, "es", { providerId: "tangol" })).toBe(`MXN $${pesos.toLocaleString("es-MX")} por persona · Equivale a $98 USD`);
    const eur = (chargeAmount(25, "EUR", rates, 3)?.centavos ?? 0) / 100;
    expect(precioAgente(25, "EUR", rates, "es", { providerId: "extime" })).toBe(`MXN $${eur} por persona · Equivale a €25 EUR`);
  });
  it("REQ-11239 REQ-11591: FREETOUR cobra en EUR en su checkout → pesos sin «unos», «Equivale a €» y comisión del banco (D4)", () => {
    expect(precioAgente(25, "EUR", rates, "es", { providerId: "freetour" })).toBe("MXN $513 por persona · Equivale a €25 EUR (se cobra en euros y tu banco puede cobrar comisión)");
  });
  it("REQ-11591: Mila nunca dice un precio aproximado de FREETOUR (sin «unos», «about», «aprox.», «~», «≈»)", () => {
    const es = precioAgente(16, "EUR", rates, "es", { providerId: "freetour" }) ?? "";
    const en = precioAgente(16, "EUR", rates, "en", { providerId: "freetour" }) ?? "";
    expect(en).toBe("MXN $328 per person · Equivalent to €16 EUR (charged in euros and your bank may add a fee)");
    for (const x of [es, en]) expect(x).not.toMatch(/\bunos\b|\babout\b|aprox|approx|~|≈/i);
    expect(precioAgente(16, "EUR", null, "es", { providerId: "freetour" })).toBe("€16 por persona (se cobra en euros y tu banco puede cobrar comisión)");
  });
  it("REQ-11211: MXN igual; sin tipo de cambio, la moneda original; 0 → null", () => {
    expect(precioAgente(1431, "MXN", rates, "es")).toBe("MXN $1,431 por persona");
    expect(precioAgente(25, "USD", null, "es", { providerId: "tangol" })).toBe("USD $25 por persona");
    expect(precioAgente(0, "EUR", rates, "es")).toBeNull();
  });
  it("REQ-11211: inglés", () => {
    expect(precioAgente(25, "USD", rates, "en", { providerId: "tangol" })).toBe("MXN $464 per person · Equivalent to $25 USD");
  });
  it("REQ-11211: el índice de tours pasa el proveedor (Tangol final, FREETOUR en EUR)", () => {
    expect(aTourAgente(fila("tangol", 98, "USD"), "es", { rates })?.price).toBe("MXN $1,817 por persona · Equivale a $98 USD");
    expect(aTourAgente(fila("freetour", 25, "EUR"), "es", { freetour: true, rates })?.price).toBe("MXN $513 por persona · Equivale a €25 EUR (se cobra en euros y tu banco puede cobrar comisión)");
  });
});

// REQ-11237: la ficha que ve Mila trae TODOS sus precios (principal, opciones y adicionales) en los mismos pesos finales
// que el sitio y Stripe; antes traía el USD original y Mila dijo «USD 435» y «Total: USD 870» (conversación real, 10 dic).
describe("REQ-11237: ficha de Mila en pesos finales", () => {
  const ficha = (providerId: string) => ({ providerId,
    price: { amount: 435, currency: "USD", per: "person" },
    options: [{ id: "a", name: "Minitrekking", price: { amount: 435, currency: "USD", per: "person" }, transferIncluded: true, startTime: null },
      { id: "b", name: "Sin precio", price: null, transferIncluded: null, startTime: null }],
    addons: [{ id: "x", kind: "transfer", name: "Traslado", price: { amount: 10, currency: "USD", per: "group" }, season: null, note: null }],
  }) as unknown as FichaModel;
  it("REQ-11237: lo cobra Stripe → principal, opciones y adicionales en MXN finales (mismo monto que cobra Stripe)", () => {
    const f = fichaEnPesosFinales(ficha("tangol"), rates, "tangol");
    const mxn = (chargeAmount(435, "USD", rates, 3)?.centavos ?? 0) / 100;
    expect(f.price).toEqual({ amount: mxn, currency: "MXN", per: "person" });
    expect(f.options[0].price).toEqual({ amount: mxn, currency: "MXN", per: "person" });
    expect(f.options[1].price).toBeNull();
    expect(f.addons?.[0].price).toEqual({ amount: (chargeAmount(10, "USD", rates, 3)?.centavos ?? 0) / 100, currency: "MXN", per: "group" });
    expect(JSON.stringify(f)).not.toMatch(/USD/);
  });
  it("REQ-11237: FREETOUR (cobra en EUR) y sin tipo de cambio se quedan igual", () => {
    const ft = { ...ficha("freetour"), price: { amount: 25, currency: "EUR", per: "person" } } as unknown as FichaModel;
    expect(fichaEnPesosFinales(ft, rates, "freetour").price).toEqual({ amount: 25, currency: "EUR", per: "person" });
    expect(fichaEnPesosFinales(ficha("tangol"), null, "tangol").price?.currency).toBe("USD");
  });
});
