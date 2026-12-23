import { describe, it, expect } from "vitest";
import { bigBusRefForTrip, buildPurchaseBody, defaultQty, optionLabel, plainPrice, unitLabel, publicCalendar, publicCity, purchaseErrorMessage } from "./public-view";
import { buildCatalogPlan } from "./catalog";
import { calendarDaySchema, productSchema } from "./schemas";
import { sampleProduct } from "./fixtures";

describe("vista pública de la compra directa", () => {
  it("REQ-3423: el calendario lleva fecha, si se vende y el retail; nunca el net", () => {
    const days = [
      calendarDaySchema.parse({ localDate: "2026-12-01", available: true, status: "FREESALE", vacancies: null, capacity: null, pricingFrom: { original: 4900, retail: 4900, net: 3920, currency: "USD", currencyPrecision: 2 } }),
      calendarDaySchema.parse({ localDate: "2026-12-25", available: false, status: "CLOSED", vacancies: null, capacity: null }),
    ];
    const out = publicCalendar(days);
    expect(out).toEqual([
      { date: "2026-12-01", available: true, from: { amount: 49, currency: "USD" } },
      { date: "2026-12-25", available: false, from: null },
    ]);
    expect(JSON.stringify(out)).not.toMatch(/net|39\.2/);
  });

  it("REQ-3423: la ciudad sale del plan; sin plan o sin ciudad, null", () => {
    const plan = buildCatalogPlan([productSchema.parse({ ...sampleProduct(), internalName: "New York Discover" })], ["NYC"], { NYC: ["new york"] }, new Date());
    expect(publicCity(plan, "NYC")?.products[0].productId).toBe("prod-hoho-nyc");
    expect(publicCity(plan, "LON")).toBeNull();
    expect(publicCity(null, "NYC")).toBeNull();
  });

  it("REQ-3423: cada rechazo tiene mensaje claro y su código HTTP", () => {
    expect(purchaseErrorMessage("sold_out")).toEqual({ status: 409, message: "Ya no hay lugares para esa fecha. Elige otra." });
    expect(purchaseErrorMessage("disabled").status).toBe(404);
    expect(purchaseErrorMessage("stripe_error").status).toBe(502);
  });
});

describe("caja de compra de Big Bus", () => {
  it("REQ-3423: solo los viajes cargados de Big Bus llevan caja de compra", () => {
    expect(bigBusRefForTrip("bbt-nyc", ["NYC"])).toBe("NYC");
    expect(bigBusRefForTrip("bbt-xyz", ["NYC"])).toBeNull();
    expect(bigBusRefForTrip("iwp-lim-01", ["NYC"])).toBeNull();
  });

  it("REQ-3423: arma el cuerpo de compra sin unidades en cero", () => {
    const body = buildPurchaseBody({
      ref: "NYC", productId: "p", optionId: "o", date: "2026-12-01", qty: { a: 2, c: 0 },
      firstName: " Ana ", lastName: "García", email: "ana@example.test ", phone: "5512345678", consent: true, language: "es",
    });
    expect(body.units).toEqual([{ id: "a", quantity: 2 }]);
    expect(body.firstName).toBe("Ana");
    expect(body.email).toBe("ana@example.test");
  });

  it("REQ-3423: precio sin formato de idioma (render determinista)", () => {
    expect(plainPrice({ amount: 49, currency: "USD" })).toBe("USD 49");
    expect(plainPrice({ amount: 49.5, currency: "USD" })).toBe("USD 49.50");
    expect(plainPrice(null)).toBe("");
  });
});

describe("bigBusRefForTrip con los ids reales de producción", () => {
  it("REQ-3423: los viajes de Big Bus en D1 tienen id cuid («cmw1…»); la ciudad sale de su código (BBT-…-NNN)", async () => {
    const { default: ciudades } = await import("../data/bigbus-ciudades.json");
    const refs = Object.keys(ciudades).filter((k) => !k.startsWith("_"));
    const codigos = (ciudades as { _codigos: Record<string, string> })._codigos;
    expect(bigBusRefForTrip("cmw1iaayz0001psp7fadjppd3", refs, "BBT-FR-M01-013", codigos)).toBe("PAR");
    expect(bigBusRefForTrip("cmw1i7cb50000psp7g2yv313s", refs, "BBT-US-M01-001", codigos)).toBe("NYC");
    expect(bigBusRefForTrip("cmw1idu7o0001psp7lbg4ofvg", refs, "BBT-AU-M01-030", codigos)).toBeNull(); // Darwin: sin ciudad en OCTO
    expect(bigBusRefForTrip("bbt-nyc", refs)).toBe("NYC"); // id del importador, como antes
  });

  it("REQ-3423: el mapa código → ciudad es el que da el importador (tripCode con seqStart de imports/bigbus-2026.json)", async () => {
    const { default: ciudades } = await import("../data/bigbus-ciudades.json");
    const { default: bundle } = await import("../../../imports/bigbus-2026.json");
    const { tripCode } = await import("@/trips/lib/code");
    const esperado = Object.fromEntries((bundle.trips as unknown as { ref: string; trip: { countries: string[]; kind: Parameters<typeof tripCode>[0]["kind"]; durationDays: number | null } }[]).map((e, i) => [
      tripCode({ initials: bundle.agency.initials, countries: e.trip.countries, kind: e.trip.kind, durationDays: e.trip.durationDays, seq: (bundle.seqStart ?? 1) + i }), e.ref]));
    expect((ciudades as { _codigos: Record<string, string> })._codigos).toEqual(esperado);
  });
});

describe("caja de compra: lo que se ve al abrirla", () => {
  const units = [
    { id: "s", type: "SENIOR", name: "Senior", minAge: 65, maxAge: 100 },
    { id: "a", type: "ADULT", name: "Adult", minAge: 18, maxAge: 64 },
  ];
  it("REQ-3423: abre con 2 adultos, no con 2 de la primera unidad", () => {
    expect(defaultQty(units)).toEqual({ s: 0, a: 2 });
    expect(defaultQty(units.slice(0, 1))).toEqual({ s: 2 });
  });
  it("REQ-3423: las personas salen en el idioma de la página", () => {
    expect(unitLabel(units[1], "es")).toBe("Adulto (18–64)");
    expect(unitLabel({ id: "x", type: "OTHER", name: "Grupo", minAge: null, maxAge: null }, "en")).toBe("Grupo");
  });
  it("REQ-3423: la opción lleva el nombre del producto y nunca «DEFAULT»", () => {
    expect(optionLabel("24-Hour Tour", "DEFAULT")).toBe("24-Hour Tour");
    expect(optionLabel("Loch Lomond", "Regular Bus")).toBe("Loch Lomond · Regular Bus");
  });
  it("REQ-3423: una fecha con retail 0 no anuncia «USD 0»", () => {
    const day = calendarDaySchema.parse({ localDate: "2026-12-23", available: true, status: "FREESALE", vacancies: null, capacity: null, pricingFrom: { original: 0, retail: 0, net: 0, currency: "USD", currencyPrecision: 2 } });
    expect(publicCalendar([day])[0].from).toBeNull();
  });
});
