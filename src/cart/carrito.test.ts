import { describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import { fichaEjemplo } from "@/ficha/lib/fixtures";
import type { FichaModel } from "@/ficha/lib/model";
import type { PanelPlan } from "@/ficha/lib/panel-plan";
import { parseStoredLines, type ServerCart } from "./lib/server-store";
import { deleteCarritoLine, getCarrito, piezaVigente, postCarrito, type CarritoDeps } from "./carrito";

const plan = { control: "request-form", chargedBy: "travelpuzzle", chargeCurrency: "USD", paymentNote: "pay-now", fellBackToAdvisor: false, leadHours: null } as PanelPlan;
const ID = "123e4567-e89b-42d3-a456-426614174000";
const SECRET = "s".repeat(43);

function deps(over: Partial<CarritoDeps> = {}, fichas: Record<string, FichaModel> = {}) {
  const store = new Map<string, ServerCart>();
  const d: CarritoDeps = {
    enabled: true,
    repo: {
      load: async (id, h) => { const c = store.get(id); return c && c.ownerHash === h ? c : null; },
      // Igual que el repositorio de D1: nuevo = solo si no existe; leído = solo si sus líneas no cambiaron.
      save: async (c) => {
        const prev = store.get(c.id);
        const ok = c.version === undefined ? !prev : !!prev && prev.ownerHash === c.ownerHash && JSON.stringify(prev.lines) === c.version;
        if (ok) store.set(c.id, { ...c, version: JSON.stringify(c.lines) });
        return ok;
      },
    },
    ficha: async (_s, slug) => (fichas[slug] ? { ficha: fichas[slug], plan } : null),
    evento: async () => null,
    proveedorDeAgencia: async (a) => (a === "ag-ext" ? "extime-travel" : null),
    sha256: async (t) => createHash("sha256").update(t).digest("hex"),
    randomId: () => ID,
    randomSecret: () => SECRET,
    now: () => new Date("2026-12-11T03:00:00Z"),
    ...over,
  };
  return { d, store };
}
const tour = fichaEjemplo();
const extime: FichaModel = { ...fichaEjemplo(), slug: "versalles", provider: "propios", code: "EXT-FR-01", externalRef: "EXT-FR-01", providerId: "ag-ext", title: "Versalles" };
const add = { source: "tour", slug: "tour-ejemplo", ref: "ejemplo-1", date: "2027-01-15", adults: 2, children: 0 };
const cookieOf = (h?: string) => (h ?? "").split(";")[0].split("=")[1];

describe("REQ-11163: ruta del carrito en servidor", () => {
  it("REQ-11163: con CART_ADD_ENABLED apagada responde 404 y no toca la base", async () => {
    const { d, store } = deps({ enabled: false }, { "tour-ejemplo": tour });
    expect((await getCarrito(d, null)).status).toBe(404);
    expect((await postCarrito(d, null, add)).status).toBe(404);
    expect(store.size).toBe(0);
  });
  it("REQ-11163: agregar crea el carrito con cookie nueva; en base solo la huella del secreto", async () => {
    const { d, store } = deps({}, { "tour-ejemplo": tour });
    const r = await postCarrito(d, null, add);
    expect(r.status).toBe(200);
    expect(r.setCookie).toMatch(/^tp_carrito=.+HttpOnly/);
    const saved = store.get(ID)!;
    expect(saved.ownerHash).toBe(createHash("sha256").update(SECRET).digest("hex"));
    expect(JSON.stringify(saved)).not.toContain(SECRET);
    expect(saved.lines[0]).toMatchObject({ provider: "ejemplo", amount: 196, currency: "USD", quote: false });
  });
  it("REQ-11163: el dueño lee su carrito por día; sin cookie o con otra, vacío", async () => {
    const { d } = deps({}, { "tour-ejemplo": tour });
    const c = cookieOf((await postCarrito(d, null, add)).setCookie);
    const mine = (await getCarrito(d, c)).body as { lines: unknown[]; days: { date: string }[]; totals: Record<string, number> };
    expect(mine.lines).toHaveLength(1);
    expect(mine.days[0].date).toBe("2027-01-15");
    expect(mine.totals).toEqual({ USD: 196 });
    expect(((await getCarrito(d, `${ID}.${"x".repeat(43)}`)).body as { lines: unknown[] }).lines).toHaveLength(0);
    expect(((await getCarrito(d, null)).body as { lines: unknown[] }).lines).toHaveLength(0);
  });
  it("REQ-11163: ficha inexistente 404, referencia que no es la de la ficha 409, fecha pasada 400", async () => {
    const { d } = deps({}, { "tour-ejemplo": tour });
    expect((await postCarrito(d, null, { ...add, slug: "otra" })).status).toBe(404);
    expect((await postCarrito(d, null, { ...add, ref: "ejemplo-9" })).status).toBe(409);
    expect((await postCarrito(d, null, { ...add, date: "2026-12-01" })).status).toBe(400);
  });
  it("REQ-11163 REQ-11186: un viaje de Extime (agencia ag-ext) no se junta con otro proveedor", async () => {
    const { d } = deps({}, { "tour-ejemplo": tour, versalles: extime });
    const c = cookieOf((await postCarrito(d, null, add)).setCookie);
    const r = await postCarrito(d, c, { source: "viaje", slug: "versalles", ref: "EXT-FR-01", date: "2027-01-16", adults: 2 });
    expect(r.status).toBe(409);
    expect((r.body as { error: string }).error).toMatch(/se reserva por separado/);
  });
  it("REQ-11163: quitar una línea solo con la cookie del dueño", async () => {
    const { d, store } = deps({}, { "tour-ejemplo": tour });
    const c = cookieOf((await postCarrito(d, null, add)).setCookie);
    await deleteCarritoLine(d, `${ID}.${"x".repeat(43)}`, { ref: "ejemplo-1", date: "2027-01-15" });
    expect(store.get(ID)!.lines).toHaveLength(1);
    await deleteCarritoLine(d, c, { ref: "ejemplo-1", date: "2027-01-15" });
    expect(store.get(ID)!.lines).toHaveLength(0);
  });

  it("REQ-11163: dos agregados a la vez: el que pierde relee y reintenta, y el carrito conserva las dos piezas", async () => {
    const { d, store } = deps({}, { "tour-ejemplo": tour });
    const cookie = cookieOf((await postCarrito(d, null, add)).setCookie);
    const save = d.repo.save;
    let carrera = true;
    d.repo.save = async (c) => {
      if (carrera) { // otra pestaña escribe justo entre la lectura y la escritura de esta petición
        carrera = false;
        const prev = store.get(ID)!;
        const lines = [...prev.lines, { ...prev.lines[0], date: "2027-01-20" }];
        store.set(ID, { ...prev, lines, version: JSON.stringify(lines) });
      }
      return save(c, "t");
    };
    const r = await postCarrito(d, cookie, { ...add, date: "2027-01-25" });
    expect(r.status).toBe(200);
    expect(store.get(ID)!.lines).toHaveLength(3);
  });
  it("REQ-11163: si la carrera no se resuelve en 3 intentos responde 409 sin perder lo guardado", async () => {
    const { d, store } = deps({}, { "tour-ejemplo": tour });
    const cookie = cookieOf((await postCarrito(d, null, add)).setCookie);
    d.repo.save = async () => false;
    const r = await postCarrito(d, cookie, { ...add, date: "2027-01-20" });
    expect(r.status).toBe(409);
    expect(store.get(ID)!.lines).toHaveLength(1);
    expect((await deleteCarritoLine(d, cookie, { ref: add.ref, date: add.date })).status).toBe(409);
  });
});

describe("REQ-11723: adicionales de un viaje de agencia en el carrito", () => {
  const viaje = {
    options: [{ id: "v0", name: "Regular", mode: "group" as const, adult: 1000, child: null, infant: null, childAgeMin: 3, childAgeMax: 11 }],
    availability: { weekdays: [], closedDates: [], seasons: [], slots: [] }, minNoticeHours: 0,
    extras: [{ id: "acro", name: "Acrobacia", price: 60 }, { id: "ind", name: "Individual", price: 516, from: true }],
  };
  const con = () => deps({ ficha: async () => ({ ficha: tour, plan, viaje }) });
  type Linea = { title: string; amount: number | null; quote: boolean; city?: string };
  const lineas = (b: unknown) => (b as { lines: Linea[] }).lines;

  it("REQ-11723: el adicional elegido entra al nombre y al monto que luego se autoriza, y la línea guarda la ciudad", async () => {
    const { d, store } = con();
    const r = await postCarrito(d, null, { ...add, addonIds: ["acro"] });
    expect(r.status).toBe(200);
    expect(lineas(r.body)).toMatchObject([{ title: `${tour.title} + Acrobacia`, amount: 2 * 1060, quote: false, city: tour.city.name }]);
    expect(store.get(ID)!.lines[0].addonIds).toEqual(["acro"]); // REQ-11724: para volver a calcularlo al autorizar
  });
  it("REQ-11723: con un adicional «desde» la pieza queda por cotizar", async () => {
    const r = await postCarrito(con().d, null, { ...add, addonIds: ["ind"] });
    expect(lineas(r.body)).toMatchObject([{ title: `${tour.title} + Individual`, amount: null, quote: true }]);
  });
  it("REQ-11724: al autorizar, la línea guardada se recalcula con el precio de hoy de su opción y adicionales", async () => {
    const { d, store } = con();
    await postCarrito(d, null, { ...add, addonIds: ["acro"] });
    const linea = store.get(ID)!.lines[0];
    const hoy = { ...viaje, options: [{ ...viaje.options[0], adult: 1100 }] };
    const p = (v: typeof viaje) => piezaVigente({ ...d, ficha: async () => ({ ficha: tour, plan, viaje: v }) }, { source: "viaje", slug: "x", lang: "es", input: linea }, d.now());
    expect(await p(hoy)).toMatchObject({ amount: 2 * 1160, quote: false });
    expect(await p({ ...hoy, extras: [] })).toBe("cambio");
    expect(await p({ ...hoy, availability: { ...viaje.availability, closedDates: [linea.date] as never[] } })).toBe("fecha");
  });
  it("REQ-11723: un adicional que ya no existe pide recargar, no se ignora", async () => {
    expect((await postCarrito(con().d, null, { ...add, addonIds: ["zz"] })).status).toBe(409);
  });
});

describe("REQ-11737: la pieza guarda la foto, el enlace y el operador de su ficha", () => {
  it("REQ-11737: tour y viaje, con la ruta de su ficha; un dato raro guardado se descarta y la línea sigue", async () => {
    const f = { ...tour, gallery: [{ url: "https://images.test/a.jpg", alt: null }], operator: "Tangol" };
    const { d, store } = deps({}, { "tour-ejemplo": f });
    expect((await postCarrito(d, null, add)).status).toBe(200);
    const linea = store.get(ID)!.lines[0];
    expect(linea.ficha).toEqual({ path: "/tours/tour-ejemplo", image: "https://images.test/a.jpg", operator: "Tangol" });
    const { d: dv } = deps({}, { versalles: extime });
    const p = await piezaVigente(dv, { source: "viaje", slug: "versalles", lang: "es", input: { ref: "ext-fr-01", date: "2027-01-15", adults: 1, children: 0 } }, dv.now());
    expect(typeof p === "object" && p.ficha?.path).toMatch(/^\/viajes\/[a-z]+\/versalles$/);
    const leida = (ficha: unknown) => parseStoredLines(JSON.stringify([{ ...linea, ficha }])).lines[0];
    expect(leida({ path: "https://otro.test/x" })).toBeTruthy();
    expect(leida({ path: "https://otro.test/x" }).ficha).toBeUndefined();
    expect(leida({ path: "/tours/x", image: "javascript:alert(1)" }).ficha).toEqual({ path: "/tours/x" });
  });
});

describe("REQ-12391: tour de Tangol en el carrito", () => {
  const f = { ...tour, price: { amount: 80, currency: "MXN", per: "person" as const } };
  const rates = { tourId: 839, currency: "USD", discarded: 0, blackouts: [], options: [{ code: "A", description: "Regular", startTime: "09:30", minRate: null, hoursBooking: 24, hoursCancelation: 48, operationDaysRaw: null }],
    rates: [{ option: "A", currency: "USD", paxFrom: 1, paxTo: 1, rackAdult: 150, rackChild: null, rackInfant: null, validFrom: "2026-12-01", validTo: "2027-03-31" }] };
  const con = (tangol: typeof rates | null) => deps({ ficha: async () => ({ ficha: f, plan, tangol }) });
  it("REQ-12391: guarda la tarifa de 1 persona en su moneda, no el «desde» de la ficha; si Tangol no contesta, por cotizar", async () => {
    const a = con(rates);
    expect((await postCarrito(a.d, null, { ...add, adults: 1 })).status).toBe(200);
    expect(a.store.get(ID)!.lines[0]).toMatchObject({ amount: 150, currency: "USD", quote: false });
    const b = con(null);
    await postCarrito(b.d, null, { ...add, adults: 1 });
    expect(b.store.get(ID)!.lines[0]).toMatchObject({ amount: null, quote: true });
  });
});
