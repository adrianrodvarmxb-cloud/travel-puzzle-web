import { describe, expect, it } from "vitest";
import { fxTableFromMxn, localPrice } from "./local-price";
import { withoutPriceDisclaimerNotes } from "./operator";
import { notaBarra } from "./mobile-bar";
import { priceDisplay } from "@/trips/lib/money";

// REQ-11458 (PO, 17-12-2026, tarjeta del PR #1352, opción C: «el cliente siempre vea el costo del proveedor en la moneda
// que lo cobre, y el costo en su moneda agregando el 3 % de cambio que ya definimos»). Folio de la regla global del 17 dic
// (excepción al congelamiento); el folio propio de este frente se asigna el 21-12-2026.
const banxico = { USD: 18, EUR: 20.5, date: "10/12/2026" };
const t = fxTableFromMxn(banxico);
const usd = { amount: 98, currency: "USD", per: "person" as const };
const eur = { amount: 84, currency: "EUR", per: "person" as const };

describe("REQ-11458: todo visitante ve la moneda del proveedor y la suya con el 3 % incluido", () => {
  it("REQ-11458: visitante de España con proveedor en USD → EUR con el 3 %, «Equivale a $98 USD» y los pesos del cargo", () => {
    const p = localPrice(usd, { visitorCountry: "ES", fx: t, lang: "es", cobroStripe: true });
    expect(p.shown).toMatchObject({ currency: "EUR" });
    expect(p.text).toMatch(/^EUR €\d[\d,]* por persona$/);
    expect(p.note).toBe("Equivale a $98 USD · Se cobra en pesos: MXN $1,817");
  });
  it("REQ-11458: la moneda del visitante lleva el 3 % (sale de los pesos finales, no del FIX)", () => {
    const p = localPrice(usd, { visitorCountry: "ES", fx: t, lang: "es", cobroStripe: true });
    // 1,817 MXN / 20.5 = 88.63 → 89; sin el 3 % sería 98 × 18 / 20.5 = 86.05 → 87
    expect(p.shown.amount).toBe(89);
  });
  it("REQ-11906: con la misma moneda del proveedor solo se dicen los pesos del cargo, sin su monto ni el 3 %", () => {
    const p = localPrice(usd, { visitorCountry: "US", fx: t, lang: "es", cobroStripe: true });
    expect(p.text).toBe("USD $101 por persona");
    expect(p.note).toBe("Se cobra en pesos: MXN $1,817");
    expect(localPrice(eur, { visitorCountry: "DE", fx: t, lang: "de", cobroStripe: true }).note).not.toContain("€84");
  });
  it("REQ-11906: en ningún idioma, moneda del operador ni país del visitante se menciona el 3 %", () => {
    const paises = ["MX", "US", "EC", "CA", "GB", "ES", "DE", "FR", "IT", "PT", "BR", "AR", "CO", "CL", "PE", "CN", "JP", "IN", "AU", "CH", null];
    const fx = { base: "MXN", date: "26/12/2026", rates: { USD: 1 / 18, EUR: 1 / 20.5, GBP: 1 / 24, CNY: 1 / 2.6, CAD: 1 / 13, BRL: 1 / 3.3 } };
    for (const lang of ["es", "en", "pt", "fr", "de", "it"] as const) {
      for (const visitorCountry of paises) {
        for (const currency of ["MXN", "USD", "EUR", "GBP", "CNY"]) {
          for (const cobroStripe of [true, false]) {
            const p = localPrice({ amount: 98, currency, per: "person" }, { visitorCountry, fx, lang, cobroStripe });
            expect(`${p.text} ${p.note ?? ""}`, `${lang} ${visitorCountry} ${currency}`).not.toMatch(/%|tipo de cambio|exchange rate|câmbio|taux de change|wechselkurs|al cambio/i);
          }
        }
      }
    }
  });
  it("REQ-11906: si falta el dato de cambio, el aviso de pago tampoco habla del tipo de cambio", () => {
    for (const lang of ["es", "en", "pt", "fr", "de", "it"]) {
      expect(priceDisplay(98, "USD", null, lang)?.rateNote).toMatch(/pesos/i);
      expect(priceDisplay(98, "USD", null, lang)?.rateNote).not.toMatch(/cambio|câmbio|exchange|taux|kurs|%/i);
    }
  });
  it("REQ-11458: México o país desconocido no cambia (pesos grandes y «Equivale a»)", () => {
    for (const visitorCountry of ["MX", null]) {
      expect(localPrice(usd, { visitorCountry, fx: t, lang: "es", cobroStripe: true }).note).toBe("Equivale a $98 USD · Precio final en pesos");
    }
  });
  it("REQ-11458: en ningún idioma la nota dice que el monto «puede variar»", () => {
    for (const lang of ["es", "en", "pt", "fr", "de", "it"] as const) {
      for (const visitorCountry of ["US", "ES", "DE", "MX"]) {
        const p = localPrice(usd, { visitorCountry, fx: t, lang, cobroStripe: true });
        expect(p.note ?? "").not.toMatch(/variar|vary|varier|abweichen/i);
        expect(`${p.text} ${p.note}`).toContain("1,817"); // los pesos del cargo siempre a la vista
      }
    }
  });
  it("REQ-11458: sin tasa para la moneda del visitante (p. ej. BRL), se queda en pesos finales con la moneda del proveedor", () => {
    const p = localPrice(usd, { visitorCountry: "BR", fx: t, lang: "pt", cobroStripe: true });
    expect(p.text).toBe("MXN $1,817 por pessoa");
    expect(p.note).toContain("$98 USD");
  });
  it("REQ-11458: la barra del celular deja solo la primera parte de la nota", () => {
    expect(notaBarra("Equivale a $98 USD · Se cobra en pesos: MXN $1,817")).toBe("Equivale a $98 USD");
    expect(notaBarra("Se cobra en pesos: MXN $1,817")).toBe("Se cobra en pesos: MXN $1,817");
  });
});

describe("REQ-11463: «Información importante» de Big Bus sin «asesor» ni avisos de que el precio cambia", () => {
  const bigbus = [
    "Sube y baja en cualquier parada de la ruta durante la vigencia de tu boleto; tu asesor te comparte el mapa de paradas y los horarios.",
    "Audioguía en español.",
    "Precio por persona publicado por el operador en su sitio el 5 nov 2026; puede cambiar por promociones o temporada.",
    "Precio publicado en GBP y convertido a USD con el tipo de cambio del 6 nov 2026 (redondeado hacia arriba); se confirma al reservar.",
  ];
  it("REQ-11463: «tu asesor te comparte» pasa a «te compartimos» y se quitan las notas de precio publicado o convertido", () => {
    expect(withoutPriceDisclaimerNotes(bigbus)).toEqual([
      "Sube y baja en cualquier parada de la ruta durante la vigencia de tu boleto; te compartimos el mapa de paradas y los horarios.",
      "Audioguía en español.",
    ]);
  });
  it("REQ-11463: en inglés igual", () => {
    expect(withoutPriceDisclaimerNotes([
      "Hop on and off at any stop; your advisor shares the stop map and timetable.",
      "Price per person published by the operator on its website on 5 Nov 2026; it may change with promotions or season.",
    ])).toEqual(["Hop on and off at any stop; we share the stop map and timetable."]);
  });
});
