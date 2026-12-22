// REQ-10962, REQ-10964: POST /api/tangol/compra (valida, re-cotiza, retiene en Stripe solo con la bandera; si no, regresa al paso). npx vitest run src/app/api/tangol/compra/route.test.ts
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TangolRates } from "@/tangol/lib/schemas";
import type { TangolPurchaseDeps } from "@/booking/tangol-purchase";
import { compra, errorDeCompra } from "@/booking/tangol-purchase-route";
import { POST } from "./route";

const rates: TangolRates = {
  tourId: 2490,
  currency: "USD",
  discarded: 0,
  options: [{ code: "A", description: "Salida de mañana", startTime: "08:00", minRate: null, hoursBooking: 24, hoursCancelation: 48, operationDaysRaw: null }],
  rates: [{ option: "A", currency: "USD", paxFrom: 1, paxTo: 10, rackAdult: 100, rackChild: 50, rackInfant: 0, validFrom: "2026-12-01", validTo: "2027-03-31" }],
  blackouts: [],
};

function fake(over: Partial<TangolPurchaseDeps> = {}) {
  const saved: Record<string, unknown>[] = [];
  const d: TangolPurchaseDeps = {
    now: new Date("2026-11-30T09:00:00Z"),
    holdFlag: "false",
    stripeFlag: "true",
    findTour: async () => ({ id: "tour_1", slug: "tour-ejemplo", title: "Minitrekking", externalId: 2490, ages: { childFrom: 3, childTo: 11 } }),
    loadRates: async () => rates,
    newId: () => "req_1",
    newRef: () => "SOL-20261130-AB12",
    saveRequest: async (row) => void saved.push(row),
    setRequestStatus: async () => undefined,
    createHold: vi.fn(async () => ({ ok: true as const, url: "https://checkout.stripe.com/c/pay/cs_test_1", centavos: 200000 })),
    log: () => undefined,
    ...over,
  };
  return { loader: async () => d, saved, d };
}

const forma = (over: Record<string, string> = {}) => {
  const f = new URLSearchParams({
    slug: "tour-ejemplo", fecha: "2026-12-02", opcion: "A", adultos: "1", ninos: "0", bebes: "0", idioma: "es", total: "100",
    nombre: "Ana", apellido: "Pérez", correo: "ana@example.com", telefono: "+52 55 1234 5678",
    viajero_0_tipo: "adult", viajero_0_nombre: "Ana", viajero_0_apellido: "Pérez", viajero_0_nacimiento: "1988-03-04",
    ...over,
  });
  return new Request("https://preview.workers.dev/api/tangol/compra", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", host: "preview.workers.dev" }, body: f.toString() });
};

describe("REQ-10962: POST /api/tangol/compra", () => {
  const antes = process.env.BOOKING_FLOW_UNICO_ENABLED;
  beforeEach(() => { process.env.BOOKING_FLOW_UNICO_ENABLED = "preview"; });
  afterEach(() => { if (antes === undefined) delete process.env.BOOKING_FLOW_UNICO_ENABLED; else process.env.BOOKING_FLOW_UNICO_ENABLED = antes; });

  it("REQ-10962: con la bandera apagada la ruta no existe (404)", async () => {
    process.env.BOOKING_FLOW_UNICO_ENABLED = "false";
    expect((await compra(forma(), fake().loader)).status).toBe(404);
    expect((await POST(forma())).status).toBe(404);
  });

  it("REQ-10962: en preview, con la bandera en «preview» pero desde un host que no es de preview, 404", async () => {
    const r = new Request("https://travelpuzzle.com.mx/api/tangol/compra", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", host: "travelpuzzle.com.mx" }, body: "slug=tour-ejemplo" });
    expect((await compra(r, fake().loader)).status).toBe(404);
  });

  it("REQ-10962: formulario inválido → 303 de vuelta al paso con `error=datos`, conservando lo que se leyó de la URL", async () => {
    const r = await compra(forma({ correo: "ana" }), fake().loader);
    expect(r.status).toBe(303);
    expect(r.headers.get("location")).toBe("https://preview.workers.dev/reservar/tour-ejemplo?paso=details&fecha=2026-12-02&opcion=A&adultos=1&ninos=0&bebes=0&error=datos");
  });

  it("REQ-11075: sin sesión (regla encendida) → 303 a entrar con regreso a este paso; nada se guarda", async () => {
    const f = fake();
    const r = await compra(forma(), f.loader, async () => ({ ok: false, reason: "login_required" }));
    expect(r.status).toBe(303);
    expect(r.headers.get("location")).toBe("https://preview.workers.dev/mi-cuenta/entrar?volver=%2Freservar%2Ftour-ejemplo%3Fpaso%3Ddetails%26fecha%3D2026-12-02%26opcion%3DA%26adultos%3D1%26ninos%3D0%26bebes%3D0");
    expect(f.saved).toHaveLength(0);
  });

  it("REQ-10962: viajeros que no cuadran → `error=travellers-count`", async () => {
    const r = await compra(forma({ adultos: "2" }), fake().loader);
    expect(r.status).toBe(303);
    expect(r.headers.get("location")).toContain("error=travellers-count");
  });

  it("REQ-10962: formulario válido con la retención apagada → 303 con `error=disabled`; nada se guarda", async () => {
    const f = fake();
    const r = await compra(forma(), f.loader);
    expect(r.status).toBe(303);
    expect(r.headers.get("location")).toBe("https://preview.workers.dev/reservar/tour-ejemplo?paso=details&fecha=2026-12-02&opcion=A&adultos=1&ninos=0&bebes=0&error=disabled");
    expect(f.saved).toHaveLength(0);
  });

  it("REQ-10962: sin cuerpo legible o sin slug no hay a dónde volver: 400", async () => {
    const r = new Request("https://preview.workers.dev/api/tangol/compra", { method: "POST", headers: { host: "preview.workers.dev", "content-type": "text/plain" }, body: "x" });
    expect((await compra(r, fake().loader)).status).toBe(400);
    expect((await compra(forma({ slug: "" }), fake().loader)).status).toBe(400);
  });
});

describe("REQ-10964: PR 4, re-cotizar y retener en Stripe (G1 = B, G10 = A, G11 = A)", () => {
  const antes = process.env.BOOKING_FLOW_UNICO_ENABLED;
  beforeEach(() => { process.env.BOOKING_FLOW_UNICO_ENABLED = "preview"; });
  afterEach(() => { if (antes === undefined) delete process.env.BOOKING_FLOW_UNICO_ENABLED; else process.env.BOOKING_FLOW_UNICO_ENABLED = antes; });

  it("REQ-10964: con la retención encendida y el total vigente, da de alta la solicitud y manda al checkout de Stripe (303)", async () => {
    const f = fake({ holdFlag: "true" });
    const r = await compra(forma(), f.loader);
    expect(r.status).toBe(303);
    expect(r.headers.get("location")).toBe("https://checkout.stripe.com/c/pay/cs_test_1");
    expect(f.saved).toHaveLength(1);
    expect(f.saved[0]).toMatchObject({ kind: "reserva", estimate: 100, currency: "USD", tripCode: "tour-ejemplo" });
  });

  it("REQ-10964: si el precio cambió al re-cotizar, vuelve al paso con `error=price-changed` y no retiene", async () => {
    const f = fake({ holdFlag: "true" });
    const r = await compra(forma({ total: "90" }), f.loader);
    expect(r.headers.get("location")).toContain("error=price-changed");
    expect(f.saved).toHaveLength(0);
    expect(f.d.createHold).not.toHaveBeenCalled();
  });

  it("REQ-10964: la edad de un niño fuera de la ficha vuelve con `error=child-age` antes de cobrar", async () => {
    const f = fake({ holdFlag: "true" });
    const r = await compra(forma({ ninos: "1", total: "150", viajero_1_tipo: "child", viajero_1_nombre: "Luis", viajero_1_apellido: "Pérez", viajero_1_nacimiento: "1988-03-04", viajero_1_edad: "16", tutor: "on" /* REQ-11410 */ }), f.loader);
    expect(r.headers.get("location")).toContain("error=child-age");
    expect(f.saved).toHaveLength(0);
  });

  it("REQ-11410: con un niño y sin la casilla del tutor vuelve con `error=guardian` y no guarda ni retiene", async () => {
    const f = fake({ holdFlag: "true" });
    const r = await compra(forma({ ninos: "1", total: "150", viajero_1_tipo: "child", viajero_1_nombre: "Luis", viajero_1_apellido: "Pérez", viajero_1_nacimiento: "1988-03-04", viajero_1_edad: "8" }), f.loader);
    expect(r.headers.get("location")).toContain("error=guardian");
    expect(f.saved).toHaveLength(0);
    expect(f.d.createHold).not.toHaveBeenCalled();
  });

  it("REQ-10964: sin tour o si Stripe falla el cliente cae al asesor (`error=unavailable`); los códigos internos no salen en la URL", async () => {
    expect(errorDeCompra("not-found")).toBe("unavailable");
    expect(errorDeCompra("stripe-error")).toBe("unavailable");
    expect(errorDeCompra("price-changed")).toBe("price-changed");
    const f = fake({ holdFlag: "true", createHold: vi.fn(async () => ({ ok: false as const, code: "stripe_error" as const })) });
    const r = await compra(forma(), f.loader);
    expect(r.headers.get("location")).toContain("error=unavailable");
  });
});
