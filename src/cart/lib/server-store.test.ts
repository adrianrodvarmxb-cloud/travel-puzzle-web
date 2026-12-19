import { describe, expect, it } from "vitest";
import {
  addLine, ServerCartError, canRead, emptyServerCart, isOwnerHash, itineraryByDay, MAX_LINES, parseAddInput, parseStoredLines, removeLine, totalsByCurrency,
  type PricedPiece, type ServerCart,
} from "./server-store";

const OWNER = "a".repeat(64);
const AT = "2026-12-10T20:00:00.000Z";
const tangol: PricedPiece = { provider: "tangol", title: "Glaciar Perito Moreno", quote: false, amount: 1500, currency: "MXN" };
const quote: PricedPiece = { provider: "exotic-escapes", title: "Circuito Rajastán", quote: true, amount: 999, currency: "USD" };

describe("REQ-11186: Extime no comparte carrito con otros proveedores", () => {
  const extime: PricedPiece = { provider: "extime-travel", title: "Versalles", quote: false, amount: 2000, currency: "MXN" };
  const at = (c: ServerCart, ref: string, p: PricedPiece) => addLine(c, { ref, date: "2027-01-15", adults: 2, children: 0, kind: "experiencia" }, p, AT);

  it("REQ-11186: Extime no entra a un carrito con Tangol, ni Tangol a uno con Extime; el carrito no cambia", () => {
    const conTangol = at(emptyServerCart("c1", OWNER), "tangol-58", tangol);
    expect(() => at(conTangol, "ext-1", extime)).toThrow(/se reserva por separado/);
    const conExtime = at(emptyServerCart("c2", OWNER), "ext-1", extime);
    expect(() => at(conExtime, "tangol-58", tangol)).toThrow(/se reserva por separado/);
    expect(conExtime.lines.map((l) => l.provider)).toEqual(["extime-travel"]);
  });

  it("REQ-11186: los demás proveedores se siguen combinando (REQ-11660 reemplaza «dos piezas de Extime sí»: ahora solo una)", () => {
    expect(() => at(at(emptyServerCart("c3", OWNER), "ext-1", extime), "ext-2", extime)).toThrow(ServerCartError); // REQ-11660
    const mixto = at(at(emptyServerCart("c4", OWNER), "tangol-58", tangol), "exo-1", quote);
    expect(mixto.lines.map((l) => l.provider)).toEqual(["tangol", "exotic-escapes"]);
  });
});

describe("REQ-11163 carrito en servidor (decisión 24): reglas puras", () => {
  it("REQ-11163: acepta lo que manda la ficha (referencia, fecha y personas) y nunca un monto del cliente", () => {
    const r = parseAddInput({ ref: "tangol-58", date: "2027-01-15", adults: 2, children: 1, kind: "experiencia", amount: 1, guardian: true /* REQ-11410 */ });
    expect(r).toEqual({ ok: true, value: { ref: "tangol-58", date: "2027-01-15", adults: 2, children: 1, kind: "experiencia", guardian: true } });
  });

  it("REQ-11163: rechaza fecha inválida, sin adultos, demasiadas personas o referencia rara", () => {
    expect(parseAddInput({ ref: "tangol-58", date: "2027-02-30", adults: 2 }).ok).toBe(false);
    expect(parseAddInput({ ref: "tangol-58", date: "15/01/2027", adults: 2 }).ok).toBe(false);
    expect(parseAddInput({ ref: "tangol-58", date: "2027-01-15", adults: 0 }).ok).toBe(false);
    expect(parseAddInput({ ref: "tangol-58", date: "2027-01-15", adults: 30 }).ok).toBe(false);
    expect(parseAddInput({ ref: "<script>", date: "2027-01-15", adults: 1 }).ok).toBe(false);
    expect(parseAddInput(null).ok).toBe(false);
  });

  it("REQ-11163: sin FREETOUR, una pieza de FREETOUR no entra desde la ficha", () => {
    const input = { ref: "freetour-12", date: "2027-01-15", adults: 1, children: 0, kind: "experiencia" as const };
    expect(() => addLine(emptyServerCart("c1", OWNER), input, { ...tangol, provider: "freetour" }, AT)).toThrow(/no se agrega/);
  });

  it("REQ-11163: la pieza «por cotizar» entra sin monto aunque el catálogo traiga uno", () => {
    const input = { ref: "exotic-7", date: "2027-01-20", adults: 2, children: 0, kind: "experiencia" as const };
    const cart = addLine(emptyServerCart("c1", OWNER), input, quote, AT);
    expect(cart.lines[0]).toMatchObject({ quote: true, amount: null, currency: null });
  });

  it("REQ-11163: la misma pieza en el mismo día no se duplica: se actualizan las personas", () => {
    const input = { ref: "tangol-58", date: "2027-01-15", adults: 2, children: 0, kind: "experiencia" as const };
    let cart = addLine(emptyServerCart("c1", OWNER), input, tangol, AT);
    cart = addLine(cart, { ...input, adults: 3 }, tangol, "2026-12-10T21:00:00.000Z");
    expect(cart.lines).toHaveLength(1);
    expect(cart.lines[0].adults).toBe(3);
    cart = addLine(cart, { ...input, date: "2027-01-16" }, tangol, AT);
    expect(cart.lines).toHaveLength(2);
  });

  it("REQ-11163: tope de piezas por carrito", () => {
    let cart: ServerCart = emptyServerCart("c1", OWNER);
    for (let i = 0; i < MAX_LINES; i++) {
      cart = addLine(cart, { ref: `tangol-${i}`, date: "2027-01-15", adults: 1, children: 0, kind: "experiencia" }, tangol, AT);
    }
    expect(() => addLine(cart, { ref: "tangol-x", date: "2027-01-15", adults: 1, children: 0, kind: "experiencia" }, tangol, AT)).toThrow();
  });

  it("REQ-11163: quitar una pieza es inmutable", () => {
    const input = { ref: "tangol-58", date: "2027-01-15", adults: 2, children: 0, kind: "experiencia" as const };
    const cart = addLine(emptyServerCart("c1", OWNER), input, tangol, AT);
    const after = removeLine(cart, "tangol-58", "2027-01-15");
    expect(after.lines).toHaveLength(0);
    expect(cart.lines).toHaveLength(1);
  });

  it("REQ-11163: carrito ajeno no se lee (dueño distinto, vacío o mal formado)", () => {
    const cart = emptyServerCart("c1", OWNER);
    expect(canRead(cart, OWNER)).toBe(true);
    expect(canRead(cart, "b".repeat(64))).toBe(false);
    expect(canRead(cart, "")).toBe(false);
    expect(canRead(cart, OWNER.slice(0, 10))).toBe(false);
    expect(canRead(null, OWNER)).toBe(false);
  });

  it("REQ-11163: totales por moneda; lo «por cotizar» no suma y se cuenta aparte", () => {
    let cart = emptyServerCart("c1", OWNER);
    cart = addLine(cart, { ref: "tangol-58", date: "2027-01-15", adults: 2, children: 0, kind: "experiencia" }, tangol, AT);
    cart = addLine(cart, { ref: "tangol-59", date: "2027-01-16", adults: 2, children: 0, kind: "experiencia" }, { ...tangol, amount: 500 }, AT);
    cart = addLine(cart, { ref: "bigbus-1", date: "2027-01-16", adults: 2, children: 0, kind: "traslado" }, { ...tangol, provider: "big-bus", currency: "USD", amount: 40 }, AT);
    cart = addLine(cart, { ref: "exotic-7", date: "2027-01-20", adults: 2, children: 0, kind: "experiencia" }, quote, AT);
    expect(totalsByCurrency(cart.lines)).toEqual({ totals: { MXN: 2000, USD: 40 }, quotes: 1 });
  });

  it("REQ-11163: itinerario por día, en orden de fecha y de agregado", () => {
    let cart = emptyServerCart("c1", OWNER);
    cart = addLine(cart, { ref: "tangol-59", date: "2027-01-16", adults: 1, children: 0, kind: "experiencia" }, tangol, "2026-12-10T20:00:00.000Z");
    cart = addLine(cart, { ref: "tangol-58", date: "2027-01-15", adults: 1, children: 0, kind: "experiencia" }, tangol, "2026-12-10T20:05:00.000Z");
    cart = addLine(cart, { ref: "bigbus-1", date: "2027-01-16", adults: 1, children: 0, kind: "traslado" }, tangol, "2026-12-10T19:00:00.000Z");
    const days = itineraryByDay(cart.lines);
    expect(days.map((d) => d.date)).toEqual(["2027-01-15", "2027-01-16"]);
    expect(days[1].lines.map((l) => l.ref)).toEqual(["bigbus-1", "tangol-59"]);
  });
});


describe("REQ-11163 parseStoredLines e isOwnerHash", () => {
  const ok = { ref: "x", date: "2027-01-10", adults: 1, children: 0, kind: "experiencia", provider: "tangol", title: "X", quote: false, amount: 10, currency: "USD", addedAt: "t" };
  it("REQ-11163: JSON roto o no arreglo = vacío con 1 descartado", () => {
    expect(parseStoredLines("{")).toEqual({ lines: [], dropped: 1 });
    expect(parseStoredLines('{"a":1}')).toEqual({ lines: [], dropped: 1 });
    expect(parseStoredLines(null)).toEqual({ lines: [], dropped: 0 });
  });
  it("REQ-11163: sin monto o sin moneda se lee como «por cotizar»", () => {
    expect(parseStoredLines(JSON.stringify([{ ...ok, currency: null }])).lines[0]).toMatchObject({ quote: true, amount: null, currency: null });
  });
  it("REQ-11163: tope de 30 y sin duplicados al leer", () => {
    const many = Array.from({ length: 32 }, (_, i) => ({ ...ok, ref: `r${i}` }));
    expect(parseStoredLines(JSON.stringify(many))).toMatchObject({ dropped: 2 });
    expect(parseStoredLines(JSON.stringify([ok, ok])).lines).toHaveLength(1);
  });
  it("REQ-11163: huella SHA-256 hex de 64", () => {
    expect(isOwnerHash("a".repeat(64))).toBe(true);
    expect(isOwnerHash("A".repeat(64))).toBe(false);
    expect(isOwnerHash("a".repeat(63))).toBe(false);
  });
});

describe("REQ-11410: Arma tu viaje pide y guarda la confirmación del tutor cuando la pieza lleva menores", () => {
  const base = { ref: "tangol-58", date: "2027-01-15", adults: 2, kind: "experiencia" };
  it("REQ-11410: con menores y sin la casilla no entra; con ella sí; sin menores no se pide", () => {
    const sin = parseAddInput({ ...base, children: 1 });
    expect(sin.ok).toBe(false);
    expect(!sin.ok && sin.error).toContain("padre, madre o tutor");
    expect(parseAddInput({ ...base, children: 1, guardian: true }).ok).toBe(true);
    expect(parseAddInput({ ...base, children: 0 }).ok).toBe(true);
  });
  it("REQ-11410: la línea guarda el registro (texto, idioma, canal y hora del alta) y se vuelve a leer de la base", () => {
    const input = parseAddInput({ ...base, children: 2, guardian: true });
    if (!input.ok) throw new Error("debió pasar");
    const cart = addLine(emptyServerCart("c1", OWNER), input.value, tangol, AT, "en");
    const line = cart.lines[0];
    expect(line.minorGuardian).toMatchObject({ channel: "arma-tu-viaje", at: AT, lang: "en", confirmed: true });
    expect("guardian" in line).toBe(false);
    const { lines } = parseStoredLines(JSON.stringify(cart.lines));
    expect(lines[0].minorGuardian).toEqual(line.minorGuardian);
  });
  it("REQ-11410: sin menores la línea no lleva registro", () => {
    const cart = addLine(emptyServerCart("c1", OWNER), { ...base, children: 0, kind: "experiencia" }, tangol, AT);
    expect(cart.lines[0].minorGuardian).toBeUndefined();
  });
});

describe("REQ-11650: el país de la pieza queda en la línea", () => {
  it("REQ-11650: addLine guarda el país de la ficha y parseStoredLines lo conserva; un país raro se descarta", () => {
    const OWNER2 = "a".repeat(64);
    const cart = addLine(emptyServerCart("c9", OWNER2), { ref: "tangol-9", date: "2027-02-01", adults: 1, children: 0, kind: "experiencia" },
      { provider: "tangol", title: "Glaciar", quote: true, amount: null, currency: null, country: "AR" }, "2026-12-18T10:00:00Z");
    expect(cart.lines[0].country).toBe("AR");
    expect(parseStoredLines(JSON.stringify(cart.lines)).lines[0].country).toBe("AR");
    expect(parseStoredLines(JSON.stringify([{ ...cart.lines[0], country: "<b>" }])).lines[0].country).toBeUndefined();
  });
});

describe("REQ-11660: el carrito en servidor no acepta una segunda experiencia de Extime", () => {
  it("REQ-11660: la segunda pieza de Extime (otra fecha) se rechaza; repetir la misma pieza y fecha solo la actualiza", () => {
    const O = "b".repeat(64);
    const ext = { provider: "extime-travel", title: "Crucero", quote: true, amount: null, currency: null };
    const base = { ref: "ext-1", date: "2027-03-01", adults: 2, children: 0, kind: "experiencia" as const };
    const c1 = addLine(emptyServerCart("c1", O), base, ext, "2026-12-18T10:00:00Z", "en");
    expect(addLine(c1, { ...base, adults: 3 }, ext, "2026-12-18T10:05:00Z", "en").lines).toHaveLength(1);
    expect(() => addLine(c1, { ...base, ref: "ext-2" }, ext, "2026-12-18T10:06:00Z", "en")).toThrow(/only one experience/i);
  });
});
