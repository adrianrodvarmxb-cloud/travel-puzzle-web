// REQ-10964: orquestador del cobro con retención de Tangol (re-cotiza, comprueba viajeros, retiene, da de alta). npx vitest run src/booking/tangol-purchase.test.ts
import { describe, expect, it, vi } from "vitest";
import type { TangolRates } from "@/tangol/lib/schemas";
import type { TangolDetailsInput } from "./lib/tangol-details";
import { tangolPeopleQuote } from "./lib/tangol-steps";
import { startTangolPurchase, type TangolPurchaseDeps } from "./tangol-purchase";

const rates: TangolRates = {
  tourId: 2490,
  currency: "USD",
  discarded: 0,
  options: [
    { code: "A", description: "Salida de mañana con traslado", startTime: "08:00", minRate: null, hoursBooking: 24, hoursCancelation: 48, operationDaysRaw: null },
    { code: "B", description: "Salida de tarde sin traslado", startTime: "14:00", minRate: null, hoursBooking: 24, hoursCancelation: 48, operationDaysRaw: null },
  ],
  rates: [
    { option: "A", currency: "USD", paxFrom: 1, paxTo: 10, rackAdult: 100, rackChild: 50, rackInfant: 0, validFrom: "2026-12-01", validTo: "2027-03-31" },
    { option: "B", currency: "USD", paxFrom: 1, paxTo: 10, rackAdult: 120, rackChild: null, rackInfant: null, validFrom: "2026-12-01", validTo: "2027-03-31" },
  ],
  blackouts: [],
};

const input: TangolDetailsInput = {
  slug: "tour-ejemplo",
  date: "2026-12-02",
  option: "A",
  people: { adults: 1, children: 1, infants: 0 },
  holder: { firstName: "Ana", lastName: "Pérez", email: "ana@example.com", phone: "+52 55 1234 5678" },
  travellers: [
    { kind: "adult", firstName: "Ana", lastName: "Pérez", age: null },
    { kind: "child", firstName: "Luis", lastName: "Pérez", age: 8 },
  ],
  hotel: "Hotel Centro",
  comments: "",
  language: "es",
  guardian: true, // REQ-11410
};

function deps(over: Partial<TangolPurchaseDeps> = {}) {
  const saved: Record<string, unknown>[] = [];
  const estados: [string, string][] = [];
  const d: TangolPurchaseDeps = {
    now: new Date("2026-11-30T09:00:00Z"),
    holdFlag: "true",
    stripeFlag: "true",
    findTour: async () => ({ id: "tour_1", slug: "tour-ejemplo", title: "Minitrekking", externalId: 2490, ages: { childFrom: 3, childTo: 11 } }),
    loadRates: async () => rates,
    newId: () => "req_1",
    newRef: () => "SOL-20261130-AB12",
    saveRequest: async (row) => void saved.push(row),
    setRequestStatus: async (id, status) => void estados.push([id, status]),
    createHold: vi.fn(async () => ({ ok: true as const, url: "https://checkout.stripe.com/c/pay/cs_test_1", centavos: 300000 })),
    log: () => undefined,
    ...over,
  };
  return { d, saved, estados };
}

describe("REQ-10964: retener en Stripe tras re-cotizar (G1 = B, G10 = A)", () => {
  it("REQ-10964: con todo en orden da de alta la solicitud (kind «reserva», total público en USD) y redirige al checkout de retención", async () => {
    const { d, saved } = deps();
    const r = await startTangolPurchase(input, 150, d);
    expect(r).toEqual({ ok: true, url: "https://checkout.stripe.com/c/pay/cs_test_1", ref: "SOL-20261130-AB12" });
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({ id: "req_1", kind: "reserva", estimate: 150, currency: "USD", optionId: "A", childAges: [8] });
    expect(d.createHold).toHaveBeenCalledWith({ requestId: "req_1", amount: 150, currency: "USD", kind: "total", hold: true });
  });

  it("REQ-10964: con `STRIPE_HOLD_ENABLED` apagada no se guarda ni se cobra nada: «disabled» (hoy en producción)", async () => {
    const { d, saved } = deps({ holdFlag: "false" });
    expect(await startTangolPurchase(input, 150, d)).toEqual({ ok: false, code: "disabled" });
    expect(saved).toHaveLength(0);
    expect(d.createHold).not.toHaveBeenCalled();
  });

  it("REQ-10964: si el total re-cotizado no es el que vio el cliente, se avisa («price-changed») y no se guarda ni se retiene", async () => {
    const { d, saved } = deps();
    expect(await startTangolPurchase(input, 140, d)).toEqual({ ok: false, code: "price-changed" });
    expect(await startTangolPurchase(input, null, d)).toEqual({ ok: false, code: "price-changed" });
    expect(saved).toHaveLength(0);
  });

  it("REQ-10964: una opción que ya no se ofrece ese día o sin tarifa para esas personas → «not-offered», nada se guarda", async () => {
    const { d, saved } = deps();
    expect(await startTangolPurchase({ ...input, option: "Z" }, 150, d)).toEqual({ ok: false, code: "not-offered" });
    // La opción B no tiene tarifa de niño: con un niño no hay total.
    expect(await startTangolPurchase({ ...input, option: "B" }, 150, d)).toEqual({ ok: false, code: "not-offered" });
    expect(saved).toHaveLength(0);
  });

  it("REQ-10964: las edades de la ficha y la recogida de la opción se comprueban antes de cobrar («child-age», «hotel»)", async () => {
    const { d } = deps();
    const mayor = { ...input, travellers: [input.travellers[0], { ...input.travellers[1], age: 15 }] };
    expect(await startTangolPurchase(mayor, 150, d)).toEqual({ ok: false, code: "child-age" });
    expect(await startTangolPurchase({ ...input, hotel: "" }, 150, d)).toEqual({ ok: false, code: "hotel" });
  });

  it("REQ-10964: sin tour, sin tarifas en vivo o con una moneda que no se cobra, la página cae al asesor («not-found» / «unavailable»)", async () => {
    expect(await startTangolPurchase(input, 150, deps({ findTour: async () => null }).d)).toEqual({ ok: false, code: "not-found" });
    expect(await startTangolPurchase(input, 150, deps({ loadRates: async () => null }).d)).toEqual({ ok: false, code: "unavailable" });
    const ars = { ...rates, currency: "ARS", rates: rates.rates.map((r) => ({ ...r, currency: "ARS" })) };
    expect(await startTangolPurchase(input, 150, deps({ loadRates: async () => ars }).d)).toEqual({ ok: false, code: "unavailable" });
  });

  it("REQ-11323: la tarifa con moneda «1» (USD en el código de Tangol) se cobra como USD; una en ARS cae al asesor y queda registrado por qué", async () => {
    const uno = { ...rates, currency: "1", rates: rates.rates.map((r) => ({ ...r, currency: "1" })) };
    const { d, saved } = deps({ loadRates: async () => uno });
    const r = await startTangolPurchase(input, 150, d);
    expect(r.ok).toBe(true);
    expect(saved[0]).toMatchObject({ estimate: 150, currency: "USD" });
    expect(d.createHold).toHaveBeenCalledWith(expect.objectContaining({ amount: 150, currency: "USD" }));
    const log = vi.fn();
    const ars = { ...rates, currency: "ARS", rates: rates.rates.map((r) => ({ ...r, currency: "ARS" })) };
    expect(await startTangolPurchase(input, 150, deps({ loadRates: async () => ars, log }).d)).toEqual({ ok: false, code: "unavailable" });
    expect(log).toHaveBeenCalledWith(expect.stringContaining("moneda"), expect.stringContaining("ARS"));
  });

  it("REQ-10964: si Stripe no abre la retención o la URL no es de checkout.stripe.com, la solicitud queda «failed» y se avisa «stripe-error»", async () => {
    const a = deps({ createHold: vi.fn(async () => ({ ok: false as const, code: "stripe_error" as const })) });
    expect(await startTangolPurchase(input, 150, a.d)).toEqual({ ok: false, code: "stripe-error" });
    expect(a.estados).toEqual([["req_1", "failed"]]);
    const b = deps({ createHold: vi.fn(async () => ({ ok: true as const, url: "http://malo.example/x", centavos: 1 })) });
    expect(await startTangolPurchase(input, 150, b.d)).toEqual({ ok: false, code: "stripe-error" });
    expect(b.estados).toEqual([["req_1", "failed"]]);
  });

  it("REQ-10964: una excepción de Tangol o de la base no tumba la ruta: «unavailable» y se registra", async () => {
    const log = vi.fn();
    const { d } = deps({ loadRates: async () => { throw new Error("pasarela caída"); }, log });
    expect(await startTangolPurchase(input, 150, d)).toEqual({ ok: false, code: "unavailable" });
    expect(log).toHaveBeenCalled();
  });
});

describe("REQ-11410: el alta de la reserva guarda la confirmación del tutor con la hora del servidor", () => {
  it("REQ-11410: la fila guardada lleva minorGuardian con la hora de `now`", async () => {
    const { d, saved } = deps();
    const r = await startTangolPurchase(input, 150, d);
    expect(r.ok).toBe(true);
    expect((saved[0].minorGuardian as { channel: string; at: string }).channel).toBe("reservar");
    expect((saved[0].minorGuardian as { at: string }).at).toBe(d.now.toISOString());
  });

  it("REQ-11654: un folio repetido no tumba la compra: se guarda con otro y la retención lleva ese folio", async () => {
    const refs = ["SOL-20261218-AAAA", "SOL-20261218-BBBB"];
    let intentos = 0;
    const { d } = deps({ newRef: () => refs.shift()!, saveRequest: async (row) => {
      intentos++;
      if (row.ref === "SOL-20261218-AAAA") throw new Error("Unique constraint failed on the fields: (`ref`)");
    } });
    const r = await startTangolPurchase(input, 150, d);
    expect(r).toMatchObject({ ok: true, ref: "SOL-20261218-BBBB" });
    expect(intentos).toBe(2);
  });
});

describe("REQ-11775: el servidor tampoco cobra a un menor fuera de la edad permitida", () => {
  const tour = { id: "tour_1", slug: "tour-ejemplo", title: "Big Ice", externalId: 2490 };
  it("REQ-11775: con 18 a 50 años y un niño en el formulario no se guarda ni se retiene nada", async () => {
    const { d, saved } = deps({ findTour: async () => ({ ...tour, ages: null, allowedAge: { min: 18, max: 50 } }) });
    expect(await startTangolPurchase(input, 150, d)).toEqual({ ok: false, code: "not-offered" });
    expect(saved).toHaveLength(0);
    expect(d.createHold).not.toHaveBeenCalled();
  });
  it("REQ-11775: desde 9 años, un niño de 8 se rechaza por su edad", async () => {
    const { d } = deps({ findTour: async () => ({ ...tour, ages: { childFrom: 9, childTo: 11 }, allowedAge: { min: 9, max: null } }) });
    expect(await startTangolPurchase(input, 150, d)).toEqual({ ok: false, code: "child-age" });
  });
  it("REQ-11775: de 18 a 50 años, un adulto con 51 (o 17) cumplidos el día del tour no se guarda ni se retiene; con 50, sí", async () => {
    const con = async (birthDate: string) => {
      const { d } = deps({ findTour: async () => ({ ...tour, ages: null, allowedAge: { min: 18, max: 50 } }) });
      return startTangolPurchase({ ...input, people: { adults: 1, children: 0, infants: 0 }, travellers: [{ kind: "adult", firstName: "Ana", lastName: "Pérez", age: null, birthDate }] }, 100, d);
    };
    expect(await con("1975-12-02")).toEqual({ ok: false, code: "age" }); // cumple 51 ese día
    expect(await con("1975-12-03")).toMatchObject({ ok: true }); // todavía 50
    expect(await con("2008-12-03")).toEqual({ ok: false, code: "age" }); // todavía 17
    expect(await con("2008-12-02")).toMatchObject({ ok: true }); // cumple 18 ese día
  });
});

describe("REQ-12334: precio por grupo de Tangol", () => {
  const grupo = { ...rates, tourId: 9974 };
  const findTour = async () => ({ id: "tour_g", slug: "tour-ejemplo", title: "Traslado", externalId: 9974, ages: { childFrom: 3, childTo: 11 } });
  it("REQ-12334: dos personas pagan el precio del grupo una sola vez", async () => {
    const { d } = deps({ findTour, loadRates: async () => grupo });
    expect((await startTangolPurchase(input, 100, d)).ok).toBe(true);
    expect(d.createHold).toHaveBeenCalledWith({ requestId: "req_1", amount: 100, currency: "USD", kind: "total", hold: true });
  });
  it("REQ-12334: dentro del cupo una línea de grupo; sobre el cupo no hay cotización", () => {
    expect(tangolPeopleQuote(grupo, { date: "2026-12-02", option: "A", adults: 7, children: 0, infants: 0 })).toMatchObject({ ok: true, total: 100, lines: [{ kind: "group", count: 1, unit: 100, subtotal: 100 }] });
    expect(tangolPeopleQuote(grupo, { date: "2026-12-02", option: "A", adults: 8, children: 0, infants: 0 })).toMatchObject({ ok: false, reason: "no-range" });
  });
});
