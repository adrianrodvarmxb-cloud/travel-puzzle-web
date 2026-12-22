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
import { AutorizarViaje } from "@/components/cart/AutorizarViaje";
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
const pago = { totalMxn: 2060, piezas: [{ itemId: "tangol-1|2027-01-15", servicio: "Lago Escondido", opera: "Tangol", fecha: "2027-01-15", montoMxn: 2060, politica: "Sin reembolso" }] };
const texto = (h: string) => h.replace(/<[^>]*>/g, "");

describe("REQ-11738: tour de pago que cobra su operador, en el carrito", () => {
  it("REQ-11738: entra con el precio, la fecha y la hora leídos en vivo, nunca con lo que mande el navegador", async () => {
    const { d, guardado } = deps(leido());
    await postCarrito(d, null, { ...pedir, amount: 1, date: "2030-01-01" });
    expect(guardado.cart!.lines[0]).toMatchObject({ ref: "freetour-6782", date: "2027-01-16", amount: 50, currency: "EUR", evento: { id: 77, hora: "10:00 AM", idioma: "Spanish", tour: "ckTour1" } });
  });

  it("REQ-11738: sin lugar, gratis, con anticipo o a la llegada no entra; un horario inexistente es 404", async () => {
    const estado = async (e: EventoLeido | null, raw: unknown = pedir) => { const { d, guardado } = deps(e); return [(await postCarrito(d, null, raw)).status, guardado.cart]; };
    expect(await estado(leido({ availableAdultPlaces: 1 }))).toEqual([409, null]);
    expect(await estado(leido({ fullPricePerGroup: { "2": 0 }, payableNowPricePerGroup: { "2": 0 } }))).toEqual([409, null]);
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
    expect([r.totalMxn, r.hayAparte]).toEqual([2000, false]);
  });

  it("REQ-11738: Mila no ve estos tours", async () => {
    const cart = { id: ID, ownerHash: await sha(SECRET), lines: [await lineaEvento()] };
    const r = await carritoParaMila({ enabled: true, repo: { loadForReader: async () => cart, load: async () => cart }, sha256: sha }, codigoLectura(ID, cart.ownerHash));
    expect(r.body).toEqual({ ok: false, motivo: "vacio" });
  });
});

describe("REQ-11738: un gran total y los dos pagos separados", () => {
  it("REQ-11738 (condición 1): el total suma lo nuestro y los euros en pesos aproximados, y dice quién cobra cada parte", async () => {
    const v = vista([tangol, await lineaEvento()]);
    expect(resumenCarrito(v, pago)).toMatchObject({ total: "MXN $3,160", aprox: true, pagos: { nuestro: "MXN $2,060", operador: "EUR €50" }, fuera: [] });
    const out = texto(renderToStaticMarkup(createElement(TripByDay, { view: v, pago })));
    expect(out).toContain("Total MXN $3,160 aprox.");
    expect(out).toContain("Son dos pagos seguidos");
    expect(out).toContain("A Travel Puzzle: MXN $2,060");
    expect(out).toContain("Al operador del tour, en euros: EUR €50");
    expect(out).toContain("Segundo pago, con el operador");
    expect(out).toMatch(/2 adultos · 10:00 AM/);
    expect(out).not.toMatch(/freetour/i);
  });

  it("REQ-11738: sin tipo de cambio no se inventa la suma: van los dos montos", async () => {
    expect(resumenCarrito(vista([tangol, await lineaEvento()], false), pago)).toMatchObject({ total: "MXN $2,060 + EUR €50", aprox: false });
  });

  it("REQ-11738: sin un pago nuestro pendiente, el tour dice «Falta pagar» y el botón abre su pago", async () => {
    const l = await lineaEvento();
    const out = renderToStaticMarkup(createElement(TripByDay, { view: vista([l]), milaHref: "https://wa.me/521" }));
    expect(texto(out)).toContain("Falta pagar");
    expect(out).toContain(hrefEvento(l.evento!, l.date, 2).replace(/&/g, "&amp;"));
    expect(out).not.toContain("data-dos-pagos");
  });

  it("REQ-11738: con segundo pago, el paso de autorizar dice «Primer pago», no «Pagas una vez»; el texto legal no cambia", () => {
    const paso = (segundoPago: boolean) => texto(renderToStaticMarkup(createElement(AutorizarViaje, { resumen: { ...pago, huella: "h", hayAparte: false, precios: {} }, lang: "es", segundoPago })));
    expect(paso(true)).toContain("Primer pago: a Travel Puzzle");
    expect(paso(true)).not.toContain("Pagas una vez");
    for (const x of [true, false]) expect(paso(x)).toContain("Al pulsar el botón autorizas a Travel Puzzle a cobrar en tu tarjeta cada servicio de esta lista");
  });

  it("REQ-11738: los textos existen en los 6 idiomas", () => {
    const k = ["approx", "firstPay", "twoPays", "toUs", "toOperator", "secondNote", "secondPay", "unpaid", "pay", "lastPay"] as const;
    for (const l of CART_LANGS) for (const x of k) expect(cartCopy(l)[x], `${l}.${x}`).toBeTruthy();
    expect(new Set(CART_LANGS.map((l) => cartCopy(l).secondNote)).size).toBe(6);
  });
});

describe("REQ-11738 (condición 6): en qué va el segundo pago", () => {
  const fila = (status: string, paymentStatus: string | null) => ({ status, paymentStatus, manageToken: "tok1" });
  it("REQ-11738: pagado sale del carrito; empezado se continúa con su mismo enlace; vencido o cancelado se empieza de nuevo", async () => {
    const l = await lineaEvento();
    const con = (f: ReturnType<typeof fila>[]) => segundosPagos([tangol, l], "Ana@X.mx", async (id, email) => (id === 77 && email === "ana@x.mx" ? f : []));
    expect(await con([fila("confirmed", "paid")])).toEqual({ pagadas: [l], continuar: {} });
    const abierto = await con([fila("pending_payment", "pending")]);
    expect(abierto).toEqual({ pagadas: [], continuar: { "freetour-6782|2027-01-16": "/reserva/tok1/pago/continuar" } });
    expect(vista([{ ...l, continuar: abierto.continuar["freetour-6782|2027-01-16"] }]).days[0].items[0].segundo!.href).toBe("/reserva/tok1/pago/continuar");
    expect(await con([fila("canceled", "expired")])).toEqual({ pagadas: [], continuar: {} });
    expect(await segundosPagos([l], null, async () => [fila("confirmed", "paid")])).toEqual({ pagadas: [], continuar: {} });
  });
});
