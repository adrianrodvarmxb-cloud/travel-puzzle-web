import { describe, expect, it } from "vitest";
import { includesView, meetingView, optionCards, optionsHeading, practicalText } from "./practical-view";
import type { FichaOption } from "./model";

const opt = (id: string, extra: Partial<FichaOption> = {}): FichaOption => ({ id, name: `Opción ${id}`, price: null, transferIncluded: null, startTime: null, ...extra });

describe("Ficha única, bloques 10–12 (lógica)", () => {
  it("REQ-10828: dos columnas con las dos listas, una si falta la otra, cero sin nada; sin repetidos ni vacíos", () => {
    expect(includesView(["Guía", "Guía", " "], ["Almuerzo"]).columns).toBe(2);
    expect(includesView(["Guía", "Guía", " "], []).includes).toEqual(["Guía"]);
    expect(includesView([], ["Almuerzo"]).columns).toBe(1);
    expect(includesView([" "], []).columns).toBe(0);
  });

  it("REQ-10829: exacto con «Cómo llegar»; zona sin botón; coordenadas inválidas → solo texto; sin nada → null", () => {
    const ex = meetingView({ kind: "exact", lat: -50.34, lng: -72.26, title: "Plaza" });
    expect(ex).toMatchObject({ kind: "exact", directionsUrl: "https://www.google.com/maps/dir/?api=1&destination=-50.34,-72.26" });
    const zone = meetingView({ kind: "zone", lat: -50.34, lng: -72.26, radiusM: 2000, title: null });
    expect(zone?.kind).toBe("zone");
    expect(zone && "directionsUrl" in zone).toBe(false);
    expect(meetingView({ kind: "exact", lat: 0, lng: 0, title: "Hoteles céntricos" })).toEqual({ kind: "text", title: "Hoteles céntricos" });
    expect(meetingView({ kind: "zone", lat: 10, lng: 10, radiusM: 0, title: null })).toBeNull();
    expect(meetingView({ kind: "none", title: "  " })).toBeNull();
  });

  it("REQ-10830: tarjetas por opción con precio final y traslado solo si se sabe; con una sola opción no sale", () => {
    expect(optionCards([opt("a", { price: { amount: 98, currency: "USD", per: "person" } })], "es")).toEqual([]);
    const cards = optionCards([
      opt("a", { price: { amount: 1782, currency: "MXN", per: "person" }, transferIncluded: true, startTime: "09:00" }),
      opt("b", { price: { amount: 0, currency: "MXN", per: "person" }, transferIncluded: false }),
      opt("c"),
    ], "es");
    expect(cards).toHaveLength(3);
    expect(cards[0]).toEqual({ id: "a", name: "Opción a", priceLabel: "MXN $1,782 por persona", localUrl: null, transfer: "Con traslado", startTime: "09:00", startTimes: ["09:00"] });
    expect(cards[1].priceLabel).toBeNull();
    expect(cards[1].transfer).toBe("Sin traslado");
    expect(cards[2].transfer).toBeNull();
    expect(JSON.stringify(cards)).not.toMatch(/N\/D/);
  });

  it("REQ-10879: con la moneda del visitante encendida cada opción con precio lleva su ruta de precio local; el texto del servidor sigue en la moneda del proveedor", () => {
    const opts = [
      opt("a", { price: { amount: 120, currency: "USD", per: "person" } }),
      opt("b", { price: { amount: 0, currency: "USD", per: "person" } }),
      opt("c", { price: { amount: 85, currency: "EUR", per: "group" } }),
    ];
    const on = optionCards(opts, "en", { localCurrency: true });
    expect(on[0].priceLabel).toBe("USD $120 per person");
    expect(on[0].localUrl).toBe("/api/precio-local?amount=120&currency=USD&per=person&lang=en");
    expect(on[1].localUrl).toBeNull(); // sin precio no hay nada que convertir
    expect(on[2].localUrl).toBe("/api/precio-local?amount=85&currency=EUR&per=group&lang=en");
    expect(optionCards(opts, "en", { localCurrency: false }).every((c) => c.localUrl === null)).toBe(true);
    expect(optionCards(opts, "en").every((c) => c.localUrl === null)).toBe(true);
  });

  it("REQ-10997 (pedido de ficha D2/F7): opciones que solo cambian de hora se juntan en UNA tarjeta con las salidas como etiquetas, sin repetir la hora en el nombre", () => {
    const t = "Navegación Canal Beagle e Isla de los Lobos";
    const cards = optionCards([
      opt("68", { name: `${t} · 09:00`, startTime: "09:00" }),
      opt("3786", { name: `${t} · 10:00`, startTime: "10:00" }),
      opt("3787", { name: `${t} · 15:00`, startTime: "15:00" }),
      opt("69", { name: `${t} · 14:00`, startTime: "14:00" }),
    ], "es");
    expect(cards).toHaveLength(1);
    expect(cards[0].name).toBe(t);
    expect(cards[0].startTimes).toEqual(["09:00", "10:00", "14:00", "15:00"]);
    expect(cards[0].startTime).toBeNull();
    expect(cards[0].priceLabel).toBeNull();
    // Con precio igual en todas, una tarjeta con ese precio; con precios distintos, siguen aparte.
    const mismo = optionCards([
      opt("a", { name: `${t} · 09:00`, startTime: "09:00", price: { amount: 111, currency: "USD", per: "person" } }),
      opt("b", { name: `${t} · 15:00`, startTime: "15:00", price: { amount: 111, currency: "USD", per: "person" } }),
    ], "es");
    expect(mismo).toHaveLength(1);
    expect(mismo[0].priceLabel).toBe("USD $111 por persona");
    const distinto = optionCards([
      opt("a", { name: `${t} · 09:00`, startTime: "09:00", price: { amount: 111, currency: "USD", per: "person" } }),
      opt("b", { name: `${t} · 15:00`, startTime: "15:00", price: { amount: 130, currency: "USD", per: "person" } }),
    ], "es");
    expect(distinto).toHaveLength(2);
    expect(distinto.map((c) => c.startTimes)).toEqual([["09:00"], ["15:00"]]);
    // Opciones con nombre distinto no se mezclan; una sola opción sigue sin tarjeta.
    expect(optionCards([opt("a", { name: "Con traslado" }), opt("b", { name: "Sin traslado" })], "es")).toHaveLength(2);
    expect(optionCards([opt("a", { name: `${t} · 09:00`, startTime: "09:00" })], "es")).toEqual([]);
    expect(optionsHeading(cards, "es")).toBe("Horarios de salida");
    expect(optionsHeading(distinto, "es")).toBe("Opciones y precios");
    expect(optionsHeading(cards, "en")).toBe("Departure times");
  });

  it("REQ-10828 REQ-10829 REQ-10830: textos en cada idioma, español por defecto", () => {
    expect(practicalText("noIncluye", "en")).toBe("Not included");
    expect(practicalText("zona", "es")).toBe("Zona aproximada");
    expect(practicalText("opciones", "xx" as never)).toBe("Opciones y precios");
  });
});

// REQ-11085 · Homologación del pedido D2/F7 (PO, 5-12-2026: «debe quedar totalmente homologado»): las salidas como
// etiquetas valen para cualquier proveedor, también cuando la hora solo viene en el nombre (viajes de agencia, Big Bus).
describe("REQ-11085: salidas como etiquetas para todos los proveedores", () => {
  const opt = (id: string, name: string, amount: number | null, startTime: string | null = null) => ({ id, name, price: amount ? { amount, currency: "USD", per: "person" as const } : null, transferIncluded: null, startTime });
  it("REQ-11085: opciones de agencia que solo cambian de hora en el nombre → una tarjeta con sus salidas", () => {
    const cards = optionCards([opt("a", "Tour panorámico de Lima · 09:00", 45), opt("b", "Tour panorámico de Lima · 15:00", 45), opt("c", "Tour panorámico de Lima - 10:30 hs", 45)], "es");
    expect(cards).toHaveLength(1);
    expect(cards[0].name).toBe("Tour panorámico de Lima");
    expect(cards[0].startTimes).toEqual(["09:00", "10:30", "15:00"]);
  });
  it("REQ-11085: opciones repetidas idénticas (mismo nombre y precio, sin hora) se juntan; si cambia el precio, no", () => {
    expect(optionCards([opt("a", "Essential · 24 horas", 52), opt("b", "Essential · 24 horas", 52), opt("c", "Explore · 48 horas", 87)], "es").map((c) => c.name)).toEqual(["Essential · 24 horas", "Explore · 48 horas"]);
    expect(optionCards([opt("a", "Circuito · 09:00", 100), opt("b", "Circuito · 15:00", 120)], "es")).toHaveLength(2);
  });
  it("REQ-11085: «24 horas» o «1 h» en el nombre no se confunden con una hora de salida", () => {
    const cards = optionCards([opt("a", "Essential · 24 horas, con crucero 1 h", 52), opt("b", "Explore · 48 horas, con crucero 1 h", 87)], "es");
    expect(cards.map((c) => c.startTimes)).toEqual([[], []]);
  });
});
