import { describe, it, expect, vi, beforeEach } from "vitest";
import { cancelPurchase, modoPruebaConCobroReal, onPurchaseExpired, onPurchasePaid, paxLabel, startPurchase, type OctoBookingRow, type PurchaseDeps, type RequestInfo } from "./purchase";
import { buildCatalogPlan } from "./lib/catalog";
import { availabilitySchema, bookingSchema, productSchema } from "./lib/schemas";
import { sampleBooking, sampleProduct } from "./lib/fixtures";
import { purchaseInputSchema } from "./lib/purchase";

const plan = buildCatalogPlan([productSchema.parse({ ...sampleProduct(), internalName: "New York Discover" })], ["NYC"], { NYC: ["new york"] }, new Date("2026-11-12T00:00:00Z"));
const input = purchaseInputSchema.parse({
  ref: "NYC", productId: "prod-hoho-nyc", optionId: "DEFAULT", date: "2026-12-01", units: [{ id: "unit-adult", quantity: 2 }],
  firstName: "Ana", lastName: "García", email: "ana@example.test", phone: "5512345678", consent: true,
});
const avail = availabilitySchema.parse({
  id: "2026-12-01T00:00:00-05:00", localDateTimeStart: "2026-12-01T00:00:00-05:00", localDateTimeEnd: "2026-12-01T23:59:00-05:00",
  utcCutoffAt: null, allDay: true, available: true, status: "FREESALE", vacancies: null,
  pricing: { original: 9800, retail: 9800, net: 7840, currency: "USD", currencyPrecision: 2, includedTaxes: [] },
});

function setup(over: Partial<PurchaseDeps> = {}) {
  const requests = new Map<string, Record<string, unknown>>();
  const bookings = new Map<string, OctoBookingRow>();
  const payments: Record<string, unknown>[] = [];
  const customer: { to: string; subject: string; text: string }[] = [];
  const team: { subject: string; text: string }[] = [];
  const api = {
    availability: vi.fn(async () => ({ items: [avail], discarded: 0 })),
    reserve: vi.fn(async () => bookingSchema.parse(sampleBooking({ status: "ON_HOLD", utcExpiresAt: "2026-11-12T10:45:00Z" }))),
    confirm: vi.fn(async () => bookingSchema.parse(sampleBooking())),
    cancel: vi.fn(async () => bookingSchema.parse(sampleBooking({ status: "CANCELLED" }))),
    getBooking: vi.fn(async () => bookingSchema.parse(sampleBooking())),
  };
  let n = 0;
  const info = (id: string): RequestInfo | null => {
    const r = requests.get(id);
    return r
      ? { id, ref: String(r.ref), tripTitle: String(r.tripTitle), date: String(r.date), firstName: String(r.firstName), lastName: String(r.lastName), email: String(r.email), phone: String(r.phone), optionName: (r.optionName as string) ?? null, adults: Number(r.adults), children: Number(r.children), infants: Number(r.infants), language: (r.language as string) ?? "es" }
      : null;
  };
  const d: PurchaseDeps = {
    // REQ-11438: la mecánica de la compra se prueba como si Big Bus tuviera convenio firmado; el candado real va en publicacion.test.ts.
    permiteCobrar: () => true,
    now: new Date("2026-11-12T10:00:00Z"), siteUrl: "https://travelpuzzle.test", logoUrl: "https://travelpuzzle.test/logo.png", cushionPct: 3,
    api, stripeEnabled: true,
    newUuid: () => "uuid-1", newId: (p) => `${p}_${++n}`, newRef: () => "SOL-20261112-AB12",
    loadPlan: async () => plan, getRates: async () => ({ USD: 18, EUR: 20, date: "2026-11-11" }), tripIdFor: (ref) => `bbt-${ref.toLowerCase()}`,
    saveRequest: async (row) => void requests.set(String(row.id), { ...row }),
    setRequestStatus: async (id, status) => void requests.set(id, { ...requests.get(id), status }),
    findRequest: async (id) => info(id),
    findRequestByRef: async (ref, email) => {
      const e = [...requests.entries()].find(([, r]) => r.ref === ref && r.email === email);
      return e ? info(e[0]) : null;
    },
    createSession: vi.fn(async () => ({ id: "cs_1", url: "https://checkout.stripe.test/cs_1" })),
    insertPayment: async (row) => void payments.push(row),
    insertBooking: async (row) => void bookings.set(row.id, row),
    updateBooking: async (id, patch) => void bookings.set(id, { ...bookings.get(id)!, ...patch }),
    findBookingByRequest: async (rid) => [...bookings.values()].find((b) => b.requestId === rid) ?? null,
    findBookingByPayment: async (pid) => [...bookings.values()].find((b) => b.paymentId === pid) ?? null,
    sendCustomer: async (m) => void customer.push(m),
    sendTeam: async (m) => void team.push(m),
    ...over,
  };
  return { d, api, requests, bookings, payments, customer, team };
}

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("iniciar la compra directa", () => {
  it("REQ-3418: apagado no hace nada", async () => {
    const { d, api } = setup({ api: null });
    expect(await startPurchase(input, d)).toEqual({ ok: false, code: "disabled" });
    expect(api.reserve).not.toHaveBeenCalled();
  });

  it("REQ-3418: aparta en Big Bus, abre Stripe en pesos y guarda solicitud, pago y apartado", async () => {
    const { d, api, requests, payments, bookings } = setup();
    const r = await startPurchase(input, d);
    expect(r).toEqual({ ok: true, url: "https://checkout.stripe.test/cs_1", ref: "SOL-20261112-AB12" });
    expect(api.reserve).toHaveBeenCalledWith(expect.objectContaining({ uuid: "uuid-1", availabilityId: avail.id, resellerReference: "SOL-20261112-AB12" }));
    // REQ-3436: la disponibilidad se pide en la moneda del plan (USD).
    expect(api.availability).toHaveBeenCalledWith(expect.objectContaining({ currency: "USD" }));
    expect(api.reserve).toHaveBeenCalledWith(expect.objectContaining({ currency: "USD" }));
    // 98 USD × 18 × 1.03 = 1,816.92 → 1,817 pesos (hacia arriba)
    expect(payments[0]).toMatchObject({ amountCentavos: 181700, originalAmount: 98, originalCurrency: "USD", kind: "total", status: "pending" });
    const params = (d.createSession as ReturnType<typeof vi.fn>).mock.calls[0][0] as Record<string, string>;
    expect(params.expires_at).toBe(String(Date.parse("2026-11-12T10:31:00Z") / 1000));
    expect([...requests.values()][0]).toMatchObject({ kind: "compra", status: "holding", tripId: "bbt-nyc", adults: 2 });
    expect([...bookings.values()][0]).toMatchObject({ status: "ON_HOLD", uuid: "uuid-1", paymentId: "pay_2" });
  });

  it("REQ-3418: si Stripe falla después de apartar, libera el apartado", async () => {
    const { d, api, requests } = setup({ createSession: async () => Promise.reject(new Error("stripe caído")) });
    expect(await startPurchase(input, d)).toEqual({ ok: false, code: "stripe_error" });
    expect(api.cancel).toHaveBeenCalledWith("uuid-1", "No se pudo abrir el pago");
    expect([...requests.values()][0].status).toBe("failed");
  });

  it("REQ-3418: sin lugar o fuera del plan, no aparta nada", async () => {
    const { d, api } = setup();
    api.availability.mockResolvedValueOnce({ items: [], discarded: 0 });
    expect(await startPurchase(input, d)).toEqual({ ok: false, code: "sold_out" });
    expect(await startPurchase({ ...input, ref: "LON" }, d)).toEqual({ ok: false, code: "not_found" });
    expect(api.reserve).not.toHaveBeenCalled();
  });
});

describe("después del pago", () => {
  it("REQ-10794: el boleto nombra al operador («Servicio operado en destino por: Big Bus Tours») cuando se le da", async () => {
    const { d, customer, requests } = setup({ operador: "Big Bus Tours" });
    await startPurchase(input, d);
    expect(await onPurchasePaid([...requests.keys()][0], d)).toBe("confirmed");
    expect(customer[0].text).toContain("Servicio operado en destino por: Big Bus Tours");
  });

  it("REQ-3419: confirma en Big Bus y manda el boleto con la referencia", async () => {
    const { d, api, bookings, customer, requests } = setup();
    await startPurchase(input, d);
    const reqId = [...requests.keys()][0];
    expect(await onPurchasePaid(reqId, d)).toBe("confirmed");
    expect(api.confirm).toHaveBeenCalledWith("uuid-1", expect.objectContaining({ resellerReference: "SOL-20261112-AB12" }));
    expect([...bookings.values()][0]).toMatchObject({ status: "CONFIRMED", supplierReference: "BB-K3RM568F" });
    expect(customer[0].subject).toBe("Travel Puzzle / Tu boleto · SOL-20261112-AB12");
    expect(customer[0].text).toContain("BB-K3RM568F");
    expect(await onPurchasePaid(reqId, d)).toBe("already");
  });

  it("REQ-3419: si Big Bus no confirma, avisa al equipo y no reembolsa solo", async () => {
    const { d, api, team, requests } = setup();
    api.confirm.mockRejectedValueOnce(new Error("INVALID_BOOKING_STATUS"));
    await startPurchase(input, d);
    const reqId = [...requests.keys()][0];
    expect(await onPurchasePaid(reqId, d)).toBe("needs_attention");
    expect(team[0].subject).toContain("Big Bus no confirmó");
    expect(team[0].text).toContain("reembolsar al cliente según la política");
    expect(requests.get(reqId)?.status).toBe("needs_attention");
  });

  it("REQ-3419: una solicitud que no es de Big Bus no se toca", async () => {
    const { d } = setup();
    expect(await onPurchasePaid("otra", d)).toBe("not_octo");
  });

  it("REQ-3419: si el pago vence, libera el apartado en Big Bus", async () => {
    const { d, api, bookings } = setup();
    await startPurchase(input, d);
    expect(await onPurchaseExpired("pay_2", d)).toBe("released");
    expect(api.cancel).toHaveBeenCalledWith("uuid-1", "Pago no completado");
    expect([...bookings.values()][0].status).toBe("RELEASED");
    expect(await onPurchaseExpired("pay_2", d)).toBe("skipped");
  });
});

describe("cancelación del cliente", () => {
  async function confirmed() {
    const s = setup();
    await startPurchase(input, s.d);
    await onPurchasePaid([...s.requests.keys()][0], s.d);
    return s;
  }

  it("REQ-3421: dentro del corte cancela en Big Bus y avisa al equipo para el reembolso", async () => {
    const { d, api, team, customer, requests } = await confirmed();
    expect(await cancelPurchase({ ref: "SOL-20261112-AB12", email: " Ana@Example.test " }, d)).toBe("cancelled");
    expect(api.cancel).toHaveBeenCalledWith("uuid-1", "Cancelación del cliente");
    expect([...requests.values()][0].status).toBe("cancel_refund_pending");
    expect(customer.at(-1)?.subject).toContain("Cancelación recibida");
    expect(team.at(-1)?.subject).toContain("procesar el reembolso");
  });

  it("REQ-3421: fuera del corte no cancela", async () => {
    const { d, api } = await confirmed();
    api.getBooking.mockResolvedValueOnce(bookingSchema.parse(sampleBooking({ cancellable: false })));
    expect(await cancelPurchase({ ref: "SOL-20261112-AB12", email: "ana@example.test" }, d)).toBe("not_cancellable");
    expect(api.cancel).not.toHaveBeenCalled();
  });

  it("REQ-3421: con otro correo no encuentra la compra", async () => {
    const { d } = await confirmed();
    expect(await cancelPurchase({ ref: "SOL-20261112-AB12", email: "otro@example.test" }, d)).toBe("not_found");
  });

  it("REQ-3420: personas en texto para el boleto", () => {
    expect(paxLabel({ adults: 2, children: 1, infants: 0 })).toBe("2 adultos, 1 niño");
  });
});

describe("REQ-11366: Big Bus en modo de prueba nunca cobra con Stripe real", () => {
  it("REQ-11366: OCTO en «test» con llave sk_live → disabled, no aparta ni abre Stripe y avisa al equipo", async () => {
    const { d, api, team } = setup({ modoPruebaConCobroReal: true });
    expect(await startPurchase(input, d)).toEqual({ ok: false, code: "disabled" });
    expect(api.reserve).not.toHaveBeenCalled();
    expect(d.createSession).not.toHaveBeenCalled();
    expect(team[0].subject).toContain("modo de prueba");
  });
  it("REQ-11366: la regla pura: solo test + sk_live bloquea", () => {
    expect(modoPruebaConCobroReal("test", "sk_live_abc")).toBe(true);
    expect(modoPruebaConCobroReal("test", "rk_live_abc")).toBe(true);
    expect(modoPruebaConCobroReal("test", "sk_test_abc")).toBe(false);
    expect(modoPruebaConCobroReal("live", "sk_live_abc")).toBe(false);
    expect(modoPruebaConCobroReal(null, "sk_live_abc")).toBe(false);
  });
});

describe("REQ-11367: si Big Bus no confirma, el cliente sabe que estamos confirmando", () => {
  it("REQ-11367: needs_attention manda «Estamos confirmando tu boleto» al cliente y avisa al equipo; no reembolsa", async () => {
    const { d, api, team, customer, requests } = setup();
    api.confirm.mockRejectedValueOnce(new Error("INVALID_BOOKING_STATUS"));
    await startPurchase(input, d);
    expect(await onPurchasePaid([...requests.keys()][0], d)).toBe("needs_attention");
    expect(customer[0]).toMatchObject({ to: "ana@example.test", subject: "Travel Puzzle / Estamos confirmando tu boleto · SOL-20261112-AB12" });
    expect(team[0].subject).toContain("Big Bus no confirmó");
  });
  it("REQ-11367: con la conexión apagada al pagar, también le llega el aviso al cliente", async () => {
    const s = setup();
    await startPurchase(input, s.d);
    s.d.api = null;
    expect(await onPurchasePaid([...s.requests.keys()][0], s.d)).toBe("needs_attention");
    expect(s.customer[0].subject).toContain("Estamos confirmando tu boleto");
  });
});

describe("REQ-11368: idioma de la compra hacia OCTO y en el boleto", () => {
  it("REQ-11368: compra en inglés → locales ['en'] y boleto en inglés", async () => {
    const { d, api, customer, requests } = setup();
    await startPurchase({ ...input, language: "en" }, d);
    await onPurchasePaid([...requests.keys()][0], d);
    expect(api.confirm).toHaveBeenCalledWith("uuid-1", expect.objectContaining({ contact: expect.objectContaining({ locales: ["en"] }) }));
    expect(customer[0].subject).toBe("Travel Puzzle / Your ticket · SOL-20261112-AB12");
  });
  it("REQ-11368: otro idioma cae a español", async () => {
    const { d, api, requests } = setup();
    await startPurchase(input, d);
    const id = [...requests.keys()][0];
    requests.set(id, { ...requests.get(id), language: "fr" });
    await onPurchasePaid(id, d);
    expect(api.confirm).toHaveBeenCalledWith("uuid-1", expect.objectContaining({ contact: expect.objectContaining({ locales: ["es"] }) }));
  });
});

describe("REQ-11369: la cancelación registra la devolución pedida al proveedor, sin reembolsar", () => {
  it("REQ-11369: cancelada en Big Bus → registrarDevolucion('devolucion_pedida'); ningún reembolso", async () => {
    const regs: string[] = [];
    const s = setup({ registrarDevolucion: async (id, nota) => void regs.push(`${id} ${nota}`) });
    await startPurchase(input, s.d);
    await onPurchasePaid([...s.requests.keys()][0], s.d);
    expect(await cancelPurchase({ ref: "SOL-20261112-AB12", email: "ana@example.test" }, s.d)).toBe("cancelled");
    expect(regs).toHaveLength(1);
    expect(regs[0]).toMatch(/^req_\d+ /);
  });
  it("REQ-11369: si el registro falla, la cancelación sigue y el equipo recibe su aviso", async () => {
    const s = setup({ registrarDevolucion: async () => { throw new Error("no such table"); } });
    await startPurchase(input, s.d);
    await onPurchasePaid([...s.requests.keys()][0], s.d);
    expect(await cancelPurchase({ ref: "SOL-20261112-AB12", email: "ana@example.test" }, s.d)).toBe("cancelled");
    expect(s.team.at(-1)?.subject).toContain("procesar el reembolso");
  });
});

describe("REQ-11415: aviso «confirmada» a Mila en la compra de Big Bus", () => {
  it("REQ-11415: al confirmar, Mila recibe folio del sitio, número de Big Bus, teléfono y cobrado; el boleto sale igual", async () => {
    const avisarMila = vi.fn(async (_c: object) => ({ enviado: true }));
    const { d, requests, customer } = setup({ avisarMila });
    await startPurchase(input, d);
    expect(await onPurchasePaid([...requests.keys()][0], d)).toBe("confirmed");
    expect(customer).toHaveLength(1);
    expect(avisarMila).toHaveBeenCalledTimes(1);
    expect(avisarMila.mock.calls[0][0]).toMatchObject({ negocio: "travel-puzzle", estado: "confirmada", folio: "SOL-20261112-AB12", confirmacion: "BB-K3RM568F", telefono: "5512345678", fecha: "2026-12-01", cobrado: true });
  });
  it("REQ-11415: si Big Bus no confirma no se avisa «confirmada»; si Mila falla, la compra queda confirmada", async () => {
    const a = vi.fn(async () => ({}));
    const s = setup({ avisarMila: a });
    s.api.confirm.mockRejectedValueOnce(new Error("500"));
    await startPurchase(input, s.d);
    expect(await onPurchasePaid([...s.requests.keys()][0], s.d)).toBe("needs_attention");
    expect(a).not.toHaveBeenCalled();
    const u = setup({ avisarMila: vi.fn(async () => { throw new Error("Mila"); }) });
    await startPurchase(input, u.d);
    expect(await onPurchasePaid([...u.requests.keys()][0], u.d)).toBe("confirmed");
  });
});

describe("REQ-11410: Big Bus con un menor pide la confirmación del padre, madre o tutor", () => {
  const conNino = purchaseInputSchema.parse({ ...input, units: [{ id: "unit-adult", quantity: 1 }, { id: "unit-child", quantity: 1 }] });
  it("REQ-11410: sin la casilla, no aparta ni guarda nada", async () => {
    const { d, api, requests } = setup();
    expect(await startPurchase(conNino, d)).toEqual({ ok: false, code: "guardian" });
    expect(api.reserve).not.toHaveBeenCalled();
    expect(requests.size).toBe(0);
  });
  it("REQ-11410: con la casilla, la solicitud guarda la confirmación con canal «bigbus»", async () => {
    const { d, requests } = setup();
    const r = await startPurchase({ ...conNino, guardian: true }, d);
    expect(r.ok).toBe(true);
    const row = [...requests.values()][0];
    expect(row.minorGuardian).toMatchObject({ channel: "bigbus", confirmed: true, at: "2026-11-12T10:00:00.000Z" });
  });
  it("REQ-11410: solo adultos no lo pide ni guarda la columna", async () => {
    const { d, requests } = setup();
    expect((await startPurchase(input, d)).ok).toBe(true);
    expect("minorGuardian" in [...requests.values()][0]).toBe(false);
  });
});

describe("REQ-11916: Big Bus cancela y la base falla", () => {
  const p = { ref: "SOL-20261112-AB12", email: "ana@example.test" };
  async function comprada(over: Partial<PurchaseDeps>) {
    const s = setup(over);
    await startPurchase(input, s.d);
    await onPurchasePaid([...s.requests.keys()][0], s.d);
    return s;
  }
  it("REQ-11916: la cancelación se informa, se pide la devolución y el equipo sabe qué no se guardó", async () => {
    const regs: string[] = [];
    const s = await comprada({ registrarDevolucion: async (id) => { regs.push(id); } });
    s.d.updateBooking = async () => { throw new Error("D1"); };
    s.d.setRequestStatus = async () => { throw new Error("D1"); };
    expect(await cancelPurchase(p, s.d)).toBe("cancelled");
    expect(regs).toHaveLength(1);
    expect(s.team.at(-1)?.text).toContain("no se guardó");
  });
  it("REQ-11916: si Big Bus ya la tiene cancelada, el reintento la anota sin volver a cancelar", async () => {
    const s = await comprada({});
    s.api.getBooking.mockResolvedValueOnce(bookingSchema.parse(sampleBooking({ status: "CANCELLED", cancellable: false })));
    expect(await cancelPurchase(p, s.d)).toBe("cancelled");
    expect(s.api.cancel).not.toHaveBeenCalled();
    expect([...s.requests.values()][0].status).toBe("cancel_refund_pending");
  });
});
