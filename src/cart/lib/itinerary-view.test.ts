import { describe, expect, it } from "vitest";
import { dayLabel, itineraryView, sinGritar } from "./itinerary-view";
import { itineraryByDay, totalsByCurrency, type ServerCartLine } from "./server-store";

const line = (o: Partial<ServerCartLine>): ServerCartLine => ({
  ref: "tangol-1", date: "2027-01-16", adults: 2, children: 0, kind: "experiencia", provider: "tangol", title: "Lago Escondido",
  quote: false, amount: 240, currency: "USD", addedAt: "2026-12-11T10:00:00Z", ...o,
});
const body = (lines: ServerCartLine[]) => ({ ok: true, lines, days: itineraryByDay(lines), ...totalsByCurrency(lines) });

describe("Tu viaje por día en «Arma tu viaje» (REQ-11163, PR 4)", () => {
  it("REQ-11163: fecha legible sin Intl (render determinista), en español y en inglés", () => {
    expect(dayLabel("2027-01-16", "es")).toBe("sábado 16 de enero de 2027");
    expect(dayLabel("2026-12-31", "es")).toBe("jueves 31 de diciembre de 2026");
    expect(dayLabel("2027-01-16", "en")).toBe("Saturday, January 16, 2027");
  });

  it("REQ-11163: días en orden, piezas con personas y precio del servidor; por cotizar sin monto; nunca el proveedor", () => {
    const v = itineraryView(body([
      line({ ref: "tangol-2", date: "2027-01-18", title: "Glaciar", adults: 1, children: 2, amount: 100, addedAt: "2026-12-11T11:00:00Z" }),
      line({}),
      line({ ref: "bigbus-9", provider: "big-bus", title: "Bus turístico", quote: true, amount: null, currency: null, addedAt: "2026-12-11T12:00:00Z" }),
    ]), "es");
    expect(v.empty).toBe(false);
    expect(v.days.map((d) => d.date)).toEqual(["2027-01-16", "2027-01-18"]);
    expect(v.days[0].items.map((i) => [i.title, i.people, i.price])).toEqual([
      ["Lago Escondido", "2 adultos", "USD $240"],
      ["Bus turístico", "2 adultos", "Por cotizar"],
    ]);
    expect(v.days[1].items[0].people).toBe("1 adulto · 2 menores");
    expect(v.totals).toEqual(["USD $340"]);
    expect(v.quotes).toBe(1);
    expect(JSON.stringify(v)).not.toMatch(/tangol"|big-bus"|provider/);
  });

  it("REQ-11163: respuesta vacía o mal formada = carrito vacío, no tumba la página", () => {
    expect(itineraryView(body([]), "es")).toMatchObject({ empty: true, days: [], totals: [], quotes: 0 });
    expect(itineraryView(null, "es").empty).toBe(true);
    expect(itineraryView({ ok: true, days: [{ date: "x", lines: [{}] }] }, "es").empty).toBe(true);
  });

  it("REQ-11163: monedas sin símbolo conocido se muestran con su código; un menor en singular", () => {
    const v = itineraryView(body([line({ amount: 50, currency: "ARS", children: 1, adults: 1 })]), "es");
    expect(v.days[0].items[0]).toMatchObject({ price: "ARS 50", people: "1 adulto · 1 menor" });
    expect(itineraryView(body([line({})]), "en").days[0].items[0]).toMatchObject({ people: "2 adults", price: "USD $240" });
  });
});

describe("REQ-11458: «Tu viaje por día» con pesos finales y la moneda del proveedor", () => {
  const fx = { USD: 18, EUR: 21, date: "2026-12-16" };
  const raw = (provider: string, currency: string, amount: number) => ({
    days: [{ date: "2027-04-05", lines: [{ ref: "ext-1", date: "2027-04-05", title: "Giverny", adults: 2, children: 0, quote: false, amount, currency, provider }] }],
    totals: { [currency]: amount }, quotes: 0,
  });
  it("REQ-11458: agencia o Tangol: pesos finales (misma fórmula del cobro) y «Equivale a €168 EUR» abajo; total en pesos", async () => {
    const { finalMXN } = await import("@/trips/lib/money");
    const v = itineraryView(raw("extime-travel", "EUR", 168), "es", fx);
    const mxn = finalMXN(168, "EUR", fx)!;
    const fmt = `MXN $${String(mxn).replace(/\B(?=(\d{3})+(?!\d))/g, ",")}`;
    expect(v.days[0].items[0]).toMatchObject({ price: fmt, sub: "Equivale a €168 EUR" });
    expect(v.totals).toEqual([fmt]);
  });
  it("REQ-11458: FREETOUR sigue en EUR (lo cobra FREETOUR) y sin tipo de cambio queda como hoy", () => {
    expect(itineraryView(raw("freetour", "EUR", 30), "es", fx).days[0].items[0]).toMatchObject({ price: "EUR €30" });
    expect(itineraryView(raw("freetour", "EUR", 30), "es", fx).days[0].items[0].sub).toBeUndefined();
    expect(itineraryView(raw("extime-travel", "EUR", 168), "es", null).days[0].items[0]).toMatchObject({ price: "EUR €168" });
  });
});

describe("REQ-11650: visas por país en «Tu viaje por día»", () => {
  it("REQ-11650: junta los países de las piezas (Schengen sale una sola vez) con su fuente", () => {
    const v = itineraryView(body([line({ country: "FR" }), line({ ref: "x-2", date: "2027-01-17", country: "IT" })]), "es");
    expect(v.visa?.length).toBeGreaterThan(0);
    expect(v.visa?.join(" ")).toMatch(/Francia y Italia|Francia/);
    expect(v.visa?.join(" ")).toMatch(/embajada|Fuente/i);
  });
  it("REQ-11650: piezas viejas sin país = sin sección de visas (no inventa)", () => {
    expect(itineraryView(body([line({})]), "es").visa ?? []).toEqual([]);
  });
});

describe("REQ-12398: opciones que el operador escribe en mayúsculas", () => {
  it("REQ-12398: se leen normales; lo ya bien escrito y las siglas solas no se tocan", () => {
    expect(sinGritar("WALKING CITY TOUR 12:00")).toBe("Walking City Tour 12:00");
    expect(sinGritar("EXCURSIÓN A PERITO MORENO")).toBe("Excursión a Perito Moreno");
    expect(sinGritar("Privado · 2 a 3 viajeros")).toBe("Privado · 2 a 3 viajeros");
    expect(sinGritar("VIP 12:00")).toBe("VIP 12:00");
  });
});
