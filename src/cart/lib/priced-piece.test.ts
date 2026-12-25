import { describe, expect, it } from "vitest";
import { fichaEjemplo } from "@/ficha/lib/fixtures";
import { cartCookieHeader, isPastDay, parseCartCookie, parseCartRequest, pricedPieceFrom, readCookie } from "./priced-piece";

const f = fichaEjemplo(); // referencia «ejemplo-1», USD 98 por persona
const cobra = { chargeCurrency: "USD" };
const sinCobro = { chargeCurrency: null };
const body = { source: "tour", slug: "tour-ejemplo", ref: "ejemplo-1", date: "2027-01-15", adults: 2, children: 1, guardian: true /* REQ-11410: hay un menor */ };

describe("REQ-11163: la ficha manda qué agrega, nunca el precio", () => {
  it("REQ-11163: acepta tour o viaje con su slug; la referencia del viaje en mayúsculas se normaliza", () => {
    const r = parseCartRequest({ ...body, source: "viaje", slug: "rajastan-clasico", ref: "TP-MX-E01-007" });
    expect(r).toEqual({ ok: true, value: { source: "viaje", slug: "rajastan-clasico", lang: "es", input: { ref: "tp-mx-e01-007", date: "2027-01-15", adults: 2, children: 1, kind: "experiencia", guardian: true } } });
  });
  it("REQ-11163: rechaza fuente o slug inválidos y fechas imposibles; ignora un precio mandado por el cliente", () => {
    expect(parseCartRequest({ ...body, source: "hotel" }).ok).toBe(false);
    expect(parseCartRequest({ ...body, slug: "../x" }).ok).toBe(false);
    expect(parseCartRequest({ ...body, date: "2027-02-30" }).ok).toBe(false);
    const r = parseCartRequest({ ...body, amount: 1 });
    expect(r.ok).toBe(true);
    expect(r.ok && "amount" in r.value.input).toBe(false);
  });
  it("REQ-11163: un día pasado no entra; hoy sí, también en la noche de México (UTC-6) cuando en UTC ya es mañana", () => {
    const now = new Date("2026-12-11T15:00:00Z");
    expect(isPastDay("2026-12-09", now)).toBe(true);
    expect(isPastDay("2026-12-11", now)).toBe(false);
    expect(isPastDay("2026-12-10", new Date("2026-12-11T03:00:00Z"))).toBe(false); // 10 dic 21:00 en CDMX
    expect(isPastDay("2026-12-10", new Date("2026-12-11T15:00:00Z"))).toBe(true);
  });
});

describe("REQ-11163: el precio lo pone el servidor desde la ficha", () => {
  it("REQ-11163: por persona multiplica adultos y menores (sin regla de menores, como adulto)", () => {
    expect(pricedPieceFrom(f, cobra, { ref: "ejemplo-1", adults: 2, children: 1 }, "ejemplo")).toEqual({ provider: "ejemplo", title: "Tour de ejemplo", quote: false, amount: 294, currency: "USD", country: "AR", city: "El Calafate" }); // REQ-11650: + país
  });
  it("REQ-11163: por grupo o total es el monto de la ficha", () => {
    const g = { ...f, price: { amount: 500, currency: "MXN", per: "group" as const } };
    expect(pricedPieceFrom(g, { chargeCurrency: "MXN" }, { ref: "ejemplo-1", adults: 4, children: 0 }, "x")?.amount).toBe(500);
  });
  it("REQ-12334: por grupo con cupo, si van más de los que cubre, la pieza queda por cotizar", () => {
    const g = { ...f, price: { amount: 230, currency: "USD", per: "group" as const, upTo: 2 } };
    expect(pricedPieceFrom(g, cobra, { ref: "ejemplo-1", adults: 2, children: 0 }, "ejemplo")).toMatchObject({ quote: false, amount: 230 });
    expect(pricedPieceFrom(g, cobra, { ref: "ejemplo-1", adults: 2, children: 1 }, "ejemplo")).toMatchObject({ quote: true, amount: null });
  });
  it("REQ-11163 REQ-11458: sin precio va por cotizar; con precio fijo sin cobro en línea lleva su monto (PO 17 dic, opción 1)", () => {
    expect(pricedPieceFrom(f, sinCobro, { ref: "ejemplo-1", adults: 2, children: 0 }, "x")).toMatchObject({ quote: false, amount: 196, currency: "USD" });
    expect(pricedPieceFrom({ ...f, price: null }, cobra, { ref: "ejemplo-1", adults: 2, children: 0 }, "x")).toMatchObject({ quote: true, amount: null });
  });
  it("REQ-11163: si la referencia no es la de esa ficha, no hay pieza", () => {
    expect(pricedPieceFrom(f, cobra, { ref: "ejemplo-2", adults: 1, children: 0 }, "x")).toBeNull();
    expect(pricedPieceFrom({ ...f, code: "TP-MX-E01-007" }, cobra, { ref: "tp-mx-e01-007", adults: 1, children: 0 }, "x")?.amount).toBe(98);
  });
});

describe("REQ-11163: cookie del dueño", () => {
  const id = "123e4567-e89b-42d3-a456-426614174000";
  const secret = "A".repeat(43);
  it("REQ-11163: ida y vuelta; HttpOnly, SameSite=Lax y Secure", () => {
    const h = cartCookieHeader(id, secret);
    expect(h).toMatch(/HttpOnly/);
    expect(h).toMatch(/SameSite=Lax/);
    expect(h).toMatch(/Secure/);
    expect(parseCartCookie(readCookie(`otra=1; ${h.split(";")[0]}`, "tp_carrito"))).toEqual({ id, secret });
  });
  it("REQ-11163: cookie malformada = sin carrito", () => {
    expect(parseCartCookie("x.y")).toBeNull();
    expect(parseCartCookie(null)).toBeNull();
    expect(parseCartCookie(`${id}.${secret}!`)).toBeNull();
  });
});

describe("REQ-11650: la pieza lleva el país de la ficha", () => {
  it("REQ-11650: con país en la ficha, la pieza lo trae en mayúsculas", () => {
    expect(pricedPieceFrom({ ...f, country: { code: "fr", name: "Francia" } }, cobra, { ref: "ejemplo-1", adults: 1, children: 0 }, "ejemplo")?.country).toBe("FR");
  });
});
