// REQ-11324: en /reservar, lo que Tangol cobra en USD se muestra en pesos finales con el 3 % (REQ-11211, opción A). npx vitest run src/booking/lib/tangol-money.test.ts
import { describe, expect, it } from "vitest";
import type { FxRates } from "@/trips/lib/money";
import { chargeAmount } from "@/payments/lib/checkout";
import type { ProviderCalendar } from "@/tours/lib/provider-availability";
import { calendarViewInPesos, pesosFinales, summaryEquivalentText, summaryPriceText, tangolPriceText, tangolQuoteView } from "./tangol-money";
import { formatAmount } from "@/ficha/lib/local-price";

const fx: FxRates = { USD: 18.5, EUR: 21, date: "2026-12-11" };

describe("REQ-11324: precio por persona y total en pesos finales, la misma cifra que cobra Stripe", () => {
  it("REQ-11324: pesos = ceil(USD × FIX × 1.03); MXN se queda; sin tipo de cambio o moneda que no cobra Stripe, null", () => {
    expect(pesosFinales(100, "USD", fx)).toBe(1906);
    expect(pesosFinales(250, "USD", fx)).toBe(4764);
    expect(pesosFinales(1000, "MXN", fx)).toBe(1000);
    expect(pesosFinales(100, "USD", null)).toBeNull();
    expect(pesosFinales(100, "ARS", fx)).toBeNull();
    expect(pesosFinales(100, null, fx)).toBeNull();
  });

  it("REQ-11324: coincide con chargeAmount (lo que Stripe retiene) en varios montos", () => {
    for (const usd of [18, 45, 99.5, 120, 250, 1234.56]) {
      expect(pesosFinales(usd, "USD", fx)! * 100).toBe(chargeAmount(usd, "USD", fx, 3)!.centavos);
    }
  });

  it("REQ-11324: el texto va en pesos «MXN $1,906» sin Intl; sin tipo de cambio cae a «USD 100» como hoy; 0 o null, null", () => {
    expect(tangolPriceText(100, "USD", fx, "es")).toBe("MXN $1,906");
    expect(tangolPriceText(100, "USD", null, "es")).toBe("USD 100");
    expect(tangolPriceText(0, "USD", fx, "es")).toBeNull();
    expect(tangolPriceText(null, "USD", fx, "es")).toBeNull();
  });

  it("REQ-11324: la vista de la cotización da cada línea y el total en pesos finales, con la leyenda «Precio final en pesos»", () => {
    const q = { lines: [{ kind: "adult" as const, count: 2, unit: 100, subtotal: 200 }, { kind: "child" as const, count: 1, unit: 50, subtotal: 50 }, { kind: "infant" as const, count: 1, unit: 0, subtotal: 0 }], total: 250, currency: "USD" };
    const v = tangolQuoteView(q, fx, "es");
    expect(v.final).toBe(true);
    expect(v.lines.map((l) => [l.kind, l.count, l.text])).toEqual([["adult", 2, "MXN $3,811"], ["child", 1, "MXN $953"], ["infant", 1, "MXN $0"]]);
    expect(v.total).toBe("MXN $4,764");
    expect(v.note).toBe("Precio final en pesos");
    expect(tangolQuoteView(q, fx, "en").note).toBe("Final price in Mexican pesos");
  });

  it("REQ-11324: sin tipo de cambio la vista se queda en la moneda del proveedor y lo dice (nunca se inventa un monto)", () => {
    const q = { lines: [{ kind: "adult" as const, count: 2, unit: 100, subtotal: 200 }], total: 200, currency: "USD" };
    const v = tangolQuoteView(q, null, "es");
    expect(v.final).toBe(false);
    expect(v.lines[0].text).toBe("USD 200");
    expect(v.total).toBe("USD 200");
    expect(v.note).toBe("Pagadero en pesos al tipo de cambio del día");
    const mxn = tangolQuoteView({ ...q, currency: "MXN" }, null, "es");
    expect(mxn.final).toBe(true);
    expect(mxn.total).toBe("MXN $200");
    expect(mxn.note).toBeNull();
  });

  it("REQ-11324: el calendario del paso de fecha muestra el «desde» del día en pesos finales; sin tipo de cambio, como hoy", () => {
    const cal: ProviderCalendar = { months: [{ month: "2026-12", days: [{ date: "2026-12-01", bookable: true, from: 120, currency: "USD" }, { date: "2026-12-02", bookable: true, from: 90, currency: "USD" }, { date: "2026-12-03", bookable: false, from: null, currency: "USD" }] }], currency: "USD", start: 0 };
    const v = calendarViewInPesos(cal, fx, "es");
    const celdas = v.months[0].cells.filter((c): c is NonNullable<typeof c> => c !== null);
    expect(celdas.map((c) => c.price)).toEqual(["MXN $2,287", "MXN $1,715", null]);
    expect(v.currency).toBe("MXN");
    const sin = calendarViewInPesos(cal, null, "es");
    expect(sin.months[0].cells.filter(Boolean).map((c) => c!.price)).toEqual(["USD 120", "USD 90", null]);
    expect(sin.currency).toBe("USD");
  });

  it("REQ-11324: el encabezado del paso de reserva va en pesos finales por persona, no en USD; sin tipo de cambio queda el texto del proveedor", () => {
    const price = { amount: 172, currency: "USD", per: "person" as const };
    expect(summaryPriceText(price, "USD $172 por persona", fx, "es")).toBe(`Desde ${formatAmount(pesosFinales(172, "USD", fx)!, "MXN", "es")} por persona`);
    expect(summaryPriceText(price, "USD $172 por persona", fx, "es")).not.toContain("USD");
    expect(summaryPriceText(price, "USD $172 por persona", null, "es")).toBe("USD $172 por persona");
    expect(summaryPriceText({ ...price, amount: 0 }, "Gratis", fx, "es")).toBe("Gratis");
    expect(summaryPriceText(null, null, fx, "es")).toBeNull();
  });

  it("REQ-11783: el encabezado dice «Desde» en los 6 idiomas: la opción elegida puede costar más que la más barata", () => {
    const price = { amount: 569, currency: "USD", per: "person" as const };
    expect((["es", "en", "pt", "de", "fr", "it"] as const).map((l) => summaryPriceText(price, null, fx, l)!.split(" MXN")[0])).toEqual(["Desde", "From", "A partir de", "Ab", "À partir de", "Da"]);
  });

  it("REQ-11458: en /reservar, junto a los pesos va «Equivale a $X USD» en el encabezado y en el total (regla del PO del 17-12-2026 en todos los lugares)", () => {
    const price = { amount: 172, currency: "USD", per: "person" as const };
    expect(summaryEquivalentText(price, fx, "es")).toBe("Equivale a $172 USD");
    expect(summaryEquivalentText(price, fx, "en")).toBe("Equivalent to $172 USD");
    expect(summaryEquivalentText(price, null, "es")).toBeNull();
    expect(summaryEquivalentText({ ...price, currency: "MXN" }, fx, "es")).toBeNull();
    expect(summaryEquivalentText({ ...price, amount: 0 }, fx, "es")).toBeNull();
    expect(summaryEquivalentText(null, fx, "es")).toBeNull();
    const q = { lines: [{ kind: "adult" as const, count: 2, unit: 100, subtotal: 200 }], total: 250.5, currency: "USD" };
    expect(tangolQuoteView(q, fx, "es").equivale).toBe("Equivale a $250.50 USD");
    expect(tangolQuoteView(q, null, "es").equivale).toBeNull();
    expect(tangolQuoteView({ ...q, currency: "MXN" }, null, "es").equivale).toBeNull();
  });
});
