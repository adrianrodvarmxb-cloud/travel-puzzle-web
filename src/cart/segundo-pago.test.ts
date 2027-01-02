import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createHash } from "node:crypto";
import { postCarrito, type CarritoDeps } from "./carrito";
import { carritoParaMila } from "./carrito-mila";
import { resumenAutorizacion, type AutorizarDeps } from "./autorizar";
import { segundosPagos } from "./segundo-pago";
import { hrefEvento, leerPeticionEvento, type EventoLeido } from "./lib/evento";
import { codigoLectura } from "./lib/mila";
import { itineraryView } from "./lib/itinerary-view";
import { resumenCarrito } from "./lib/resumen";
import { CART_LANGS, cartCopy } from "./lib/copy";
import { itineraryByDay, parseStoredLines, totalsByCurrency, type ServerCart, type ServerCartLine } from "./lib/server-store";
import { TripByDay } from "@/components/cart/TripByDay";

const ID = "123e4567-e89b-42d3-a456-426614174000", SECRET = "s".repeat(43);
const sha = async (t: string) => createHash("sha256").update(t).digest("hex");
const leido = (o: Partial<EventoLeido["detalle"]> = {}): EventoLeido => ({
  detalle: { id: 77, isAvailable: true, minAdultsPerBooking: 1, availableAdultPlaces: 8, availableChildrenPlaces: 0, isPhoneRequired: false, fullPricePerGroup: { "2": 50 }, payableNowPricePerGroup: { "2": 50 }, isPartiallyPaid: false, ...o } as EventoLeido["detalle"],
  info: { date: "2027-01-16 10:00:00", utcDate: "2027-01-16 09:00:00", language: "Spanish" },
  tour: { externalId: 6782, title: "Montmartre a pie", image: "https://x.mx/m.jpg", operator: "Guías de París", country: "FR", city: "París" },
});
const pedir = { source: "evento", evento: 77, tour: "ckTour1", adults: 2, lang: "es" };

function deps(e: EventoLeido | null) {
  const guardado: { cart: ServerCart | null } = { cart: null };
  const d = {
    enabled: true, repo: { load: async () => guardado.cart, save: async (c: ServerCart) => { guardado.cart = c; return true; } },
    ficha: async () => null, evento: async () => e, proveedorDeAgencia: async () => null, sha256: sha, randomId: () => ID, randomSecret: () => SECRET, now: () => new Date("2026-12-22T00:00:00Z"),
  } satisfies CarritoDeps;
  return { d, guardado };
}
async function lineaEvento(): Promise<ServerCartLine> {
  const { d, guardado } = deps(leido());
  expect((await postCarrito(d, null, pedir)).status).toBe(200);
  return parseStoredLines(JSON.stringify(guardado.cart!.lines)).lines[0]; // tal como vuelve de la base
}
const tangol: ServerCartLine = { ref: "tangol-1", date: "2027-01-15", adults: 2, children: 0, kind: "experiencia", provider: "tangol", title: "Lago Escondido", quote: false, amount: 100, currency: "USD", addedAt: "2026-12-11T10:00:00Z", addonIds: [] };
const fx = { USD: 20, EUR: 22, date: "2026-12-21" };
const vista = (lines: (ServerCartLine & { continuar?: string })[], conFx = true) => itineraryView({ ok: true, lines, days: itineraryByDay(lines), ...totalsByCurrency(lines) }, "es", conFx ? fx : null);
const texto = (h: string) => h.replace(/<[^>]*>/g, "");

describe("REQ-11738: tour de pago que cobra su operador, en el carrito", () => {
  it("REQ-11738: entra con el precio, la fecha y la hora leídos en vivo, nunca con lo que mande el navegador", async () => {
    const { d, guardado } = deps(leido());
    await postCarrito(d, null, { ...pedir, amount: 1, date: "2030-01-01" });
    expect(guardado.cart!.lines[0]).toMatchObject({ ref: "freetour-6782", date: "2027-01-16", amount: 50, currency: "EUR", evento: { id: 77, hora: "10:00 AM", idioma: "Spanish", tour: "ckTour1" } });
  });

  it("REQ-11738: sin lugar, con anticipo o a la llegada no entra; un horario inexistente es 404", async () => {
    const estado = async (e: EventoLeido | null, raw: unknown = pedir) => { const { d, guardado } = deps(e); return [(await postCarrito(d, null, raw)).status, guardado.cart]; };
    expect(await estado(leido({ availableAdultPlaces: 1 }))).toEqual([409, null]);
    expect(await estado(leido({ payableNowPricePerGroup: { "2": 10 }, isPartiallyPaid: true }))).toEqual([409, null]);
    expect(await estado(leido({ payableNowPricePerGroup: { "2": 0 } }))).toEqual([409, null]);
    expect(await estado(null)).toEqual([404, null]);
    expect(await estado(leido(), { ...pedir, evento: "77" })).toEqual([400, null]);
    expect(leerPeticionEvento({ source: "tour" })).toBeNull();
  });

  it("REQ-11738 (condiciones 2 y 4): nunca entra en la autorización de Travel Puzzle, aunque el proveedor pudiera cobrarse", async () => {
    const lines = [tangol, await lineaEvento()];
    const d = {
      enabled: true, carrito: async () => ({ id: "c", lines }), puedeCobrar: async () => true, yaAutorizadas: async () => [], nombreProveedor: (p: string) => p,
      aMxn: (a: number) => a * 20, montoVigente: async (l: ServerCartLine) => ({ amount: l.amount!, currency: l.currency! }), politica: async () => "Sin reembolso",
    } as unknown as AutorizarDeps;
    const r = (await resumenAutorizacion(d, "c", "es"))!;
    expect(r.piezas.map((p) => p.itemId)).toEqual(["tangol-1|2027-01-15"]);
  });

  it("REQ-12538 (reemplaza esa parte de REQ-11738): Mila los ve, marcados como pago aparte", async () => {
    const cart = { id: ID, ownerHash: await sha(SECRET), lines: [await lineaEvento()] };
    const r = await carritoParaMila({ enabled: true, repo: { loadForReader: async () => cart, load: async () => cart }, sha256: sha }, codigoLectura(ID, cart.ownerHash));
    expect((r.body as { piezas: Record<string, unknown>[] }).piezas[0].pagoAparte).toBeTruthy();
    expect(JSON.stringify(r.body)).not.toMatch(/freetour/i);
  });
});

describe("REQ-11738: un gran total y quién cobra cada parte", () => {
  const pinta = (v: ReturnType<typeof vista>, estados = {}) => renderToStaticMarkup(createElement(TripByDay, { view: v, hoy: "2026-12-26", estados }));

  it("REQ-11738 (condición 1): el total suma lo nuestro y los euros en pesos aproximados, y dice quién cobra cada parte", async () => {
    const v = vista([{ ...tangol, ficha: { path: "/tours/lago-escondido" } }, await lineaEvento()]);
    expect(resumenCarrito(v)).toEqual({ total: "MXN $3,160", aprox: true, cobran: { nuestro: "MXN $2,060", operador: "EUR €50" } });
    const out = texto(pinta(v));
    expect(out).toContain("Total MXN $3,160 aprox.");
    expect(out).toContain("A Travel Puzzle: MXN $2,060");
    expect(out).toContain("Al operador del tour, en euros: EUR €50");
    expect(out).toContain("El operador cobra en su página, en euros y en ese momento");
    expect(out).toMatch(/2 adultos · 10:00 AM/);
    expect(out).not.toMatch(/freetour/i);
  });

  it("REQ-11738: sin tipo de cambio no se inventa la suma: van los dos montos", async () => {
    expect(resumenCarrito(vista([tangol, await lineaEvento()], false))).toMatchObject({ total: "EUR €50 + USD $100", aprox: false });
  });

  it("REQ-11738 REQ-12398: lo del operador va al final; cuando ya solo falta eso, «Lo quiero» abre su pago", async () => {
    const l = await lineaEvento(), antes = { ...tangol, date: "2027-01-20", ficha: { path: "/tours/lago-escondido" } };
    const href = hrefEvento(l.evento!, l.date, 2).replace(/&/g, "&amp;");
    const primero = pinta(vista([antes, l]));
    expect(primero.indexOf("Lago Escondido")).toBeLessThan(primero.indexOf("Montmartre a pie"));
    expect(primero).not.toContain(href);
    expect(pinta(vista([antes, l]), { "tangol-1|2027-01-20": { estado: "confirmando", href: "/x" } })).toContain(href);
  });

  it("REQ-11738: los textos existen en los 6 idiomas", () => {
    const k = ["approx", "toUs", "toOperator", "secondNote", "lastPay"] as const;
    for (const l of CART_LANGS) for (const x of k) expect(cartCopy(l)[x], `${l}.${x}`).toBeTruthy();
    expect(new Set(CART_LANGS.map((l) => cartCopy(l).secondNote)).size).toBe(6);
  });
});

describe("REQ-11738 (condición 6): en qué va el segundo pago", () => {
  const fila = (status: string, paymentStatus: string | null) => ({ status, paymentStatus, manageToken: "tok1" });
  it("REQ-11738: pagado sale «Reservado» con su enlace; empezado se continúa con su mismo enlace; vencido o cancelado se empieza de nuevo", async () => {
    const l = await lineaEvento();
    const con = (f: ReturnType<typeof fila>[]) => segundosPagos([tangol, l], "Ana@X.mx", async (id, email) => (id === 77 && email === "ana@x.mx" ? f : []));
    expect(await con([fila("confirmed", "paid")])).toEqual({ pagadas: { "freetour-6782|2027-01-16": "/reserva/tok1" }, continuar: {} });
    const abierto = await con([fila("pending_payment", "pending")]);
    expect(abierto).toEqual({ pagadas: {}, continuar: { "freetour-6782|2027-01-16": "/reserva/tok1/pago/continuar" } });
    expect(vista([{ ...l, continuar: abierto.continuar["freetour-6782|2027-01-16"] }]).days[0].items[0].segundo!.href).toBe("/reserva/tok1/pago/continuar");
    expect(await con([fila("canceled", "expired")])).toEqual({ pagadas: {}, continuar: {} });
    expect(await segundosPagos([l], null, async () => [fila("confirmed", "paid")])).toEqual({ pagadas: {}, continuar: {} });
  });
});

const gratis = () => leido({ fullPricePerGroup: { "2": 0 }, payableNowPricePerGroup: { "2": 0 } });
async function lineaGratis(tourExt: number, evento: number): Promise<ServerCartLine> {
  const e = gratis();
  const { d, guardado } = deps({ ...e, detalle: { ...e.detalle, id: evento }, tour: { ...e.tour, externalId: tourExt } });
  expect((await postCarrito(d, null, { ...pedir, evento })).status).toBe(200);
  return parseStoredLines(JSON.stringify(guardado.cart!.lines)).lines[0];
}

describe("REQ-12539: free tours en «Arma tu viaje»", () => {
  it("REQ-12539: dos free tours en la misma ciudad y hora salen los dos, sin cobro, con su liga y aviso de empalme", async () => {
    const v = vista([await lineaGratis(1, 77), await lineaGratis(2, 78)]);
    const items = v.days[0].items;
    expect(items.map((i) => i.price)).toEqual(["Sin costo al reservar", "Sin costo al reservar"]);
    expect(items.map((i) => i.segundo?.eur)).toEqual([0, 0]);
    expect(items[0].segundo!.href).toMatch(/^\/events\/77\?/);
    expect(items[0].segundo!.href).not.toContain("segundo=1");
    expect(items.every((i) => i.empalme)).toBe(true);
    expect(resumenCarrito(v)).toEqual({ total: "MXN $0", aprox: false, cobran: null });
    const out = texto(renderToStaticMarkup(createElement(TripByDay, { view: v, hoy: "2026-12-26", estados: {} })));
    expect(out).toContain("se empalma");
    expect(out).toContain("Se reservan uno por uno.");
    expect(out).not.toMatch(/pagan|pagos/);
    expect(out).not.toContain("€0");
  });

  it("REQ-12539: con un tour que sí se cobra, el total no cambia y un solo free tour no avisa empalme", async () => {
    const v = vista([tangol, await lineaGratis(1, 77)]);
    expect(resumenCarrito(v)).toEqual({ total: "MXN $2,060", aprox: false, cobran: null });
    expect(v.days.flatMap((d) => d.items).some((i) => i.empalme)).toBe(false);
  });

  it("REQ-12540: ya reservado (sin pago) queda «Reservado»; cancelado no", async () => {
    const l = await lineaGratis(1, 77);
    const con = (status: string) => segundosPagos([l], "a@x.mx", async () => [{ status, paymentStatus: null, manageToken: "tok" }]);
    expect(Object.values((await con("confirmed")).pagadas)).toEqual(["/reserva/tok"]);
    expect((await con("canceled")).pagadas).toEqual({});
  });
});
