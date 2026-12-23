import { describe, it, expect, vi } from "vitest";
import { settleHold, type SettleDeps, type HeldPayment } from "./settle";

const held: HeldPayment = {
  payment: { id: "pay_h1", paymentIntent: "pi_h1", amountCentavos: 150000, originalAmount: 1500, originalCurrency: "MXN", kind: "total" },
  request: { id: "req_1", ref: "SOL-20261113-AB12", tripTitle: "Machu Picchu 2D", email: "ana@example.com", firstName: "Ana", date: "2026-12-10", adults: 2, children: 0, infants: 0 },
};
const same = { date: "2026-12-10", adults: 2, children: 0, infants: 0, amount: 1500, currency: "MXN" };

function deps(over: Partial<SettleDeps> = {}): SettleDeps {
  return {
    enabled: true, now: new Date("2026-11-14T16:00:00Z"), siteUrl: "https://travelpuzzle.com.mx", logoUrl: "https://travelpuzzle.com.mx/brand/logo-tp-oscuro.png",
    findHeld: vi.fn(async () => held),
    capture: vi.fn(async () => ({})), cancel: vi.fn(async () => ({})),
    markCaptured: vi.fn(async () => true), markReleased: vi.fn(async () => true),
    setRequestStatus: vi.fn(async () => undefined),
    sendCustomer: vi.fn(async () => "m"), sendTeam: vi.fn(async () => "m"),
    ...over,
  };
}

describe("settleHold: cobrar", () => {
  it("REQ-3483: la confirmación coincide → captura lo retenido, pago Pagado, solicitud Pagada y correos", async () => {
    const d = deps();
    const r = await settleHold({ ref: held.request.ref, action: "capture", confirmation: same }, d);
    expect(r).toEqual({ ok: true, result: "captured", centavos: 150000 });
    expect(d.capture).toHaveBeenCalledWith("pi_h1", 150000, "capture_pay_h1");
    expect(d.markCaptured).toHaveBeenCalledWith("pay_h1", { paidAt: d.now, amountCentavos: 150000 });
    expect(d.setRequestStatus).toHaveBeenCalledWith("req_1", "paid");
    expect(d.sendCustomer).toHaveBeenCalledTimes(1);
    expect((d.sendCustomer as ReturnType<typeof vi.fn>).mock.calls[0][0].subject).toContain("Recibimos tu pago");
    expect(d.sendTeam).toHaveBeenCalledTimes(1);
  });
  it("REQ-11862: solo dice «confirmada por el operador» si hubo confirmación; el cobro a mano del gestor no", async () => {
    const texto = async (i: Partial<Parameters<typeof settleHold>[0]>) => {
      const d = deps();
      await settleHold({ ref: held.request.ref, action: "capture", ...i }, d);
      return (d.sendCustomer as ReturnType<typeof vi.fn>).mock.calls[0][0].text as string;
    };
    expect(await texto({ confirmation: same })).toContain("confirmada por el operador");
    expect(await texto({ confirmadoPorEnlace: { numero: "OP-1" } })).toContain("confirmada por el operador");
    const aMano = await texto({ poApproved: true, poNote: "gestor (ADMIN)" });
    expect(aMano).not.toContain("confirmada por el operador");
    expect(aMano).toContain("te escribimos con la confirmación");
  });
  it("REQ-10794: al cobrar, «Recibimos tu pago» nombra al operador de la reserva si consta", async () => {
    const d = deps({ findHeld: vi.fn(async () => ({ ...held, request: { ...held.request, operador: "Destino Colombia" } })) });
    await settleHold({ ref: held.request.ref, action: "capture", confirmation: same }, d);
    expect((d.sendCustomer as ReturnType<typeof vi.fn>).mock.calls[0][0].text).toContain("Servicio operado en destino por: Destino Colombia");
  });
  it("REQ-11553: al cobrar la retención de un viaje con vuelo interno, «Recibimos tu pago» trae la liga de AirHelp", async () => {
    const d = deps({ findHeld: vi.fn(async () => ({ ...held, request: { ...held.request, vueloInterno: true } })) });
    await settleHold({ ref: held.request.ref, action: "capture", confirmation: same }, d);
    expect((d.sendCustomer as ReturnType<typeof vi.fn>).mock.calls[0][0].html).toContain("data-reclamo");
  });
  it("REQ-11336: con silenciarCliente captura igual pero no manda «Recibimos tu pago» al cliente (el voucher ya lo cubre); el equipo sí", async () => {
    const d = deps();
    const r = await settleHold({ ref: held.request.ref, action: "capture", confirmation: same, silenciarCliente: true }, d);
    expect(r).toEqual({ ok: true, result: "captured", centavos: 150000 });
    expect(d.sendCustomer).not.toHaveBeenCalled();
    expect(d.sendTeam).toHaveBeenCalledTimes(1);
  });
  it("REQ-3483: si la confirmación no coincide NO captura y devuelve los motivos para pedir el OK al PO", async () => {
    const d = deps();
    const r = await settleHold({ ref: held.request.ref, action: "capture", confirmation: { ...same, date: "2026-12-11", amount: 1700 } }, d);
    expect(r).toEqual({ ok: false, code: "needs_po", reasons: ["date_changed", "price_changed"] });
    expect(d.capture).not.toHaveBeenCalled();
    expect(d.setRequestStatus).not.toHaveBeenCalled();
  });
  it("REQ-3483: con el OK del PO captura aunque no coincida, y deja constancia en el registro", async () => {
    const log = vi.spyOn(console, "info").mockImplementation(() => undefined);
    const d = deps();
    const r = await settleHold({ ref: held.request.ref, action: "capture", confirmation: { ...same, date: "2026-12-11" }, poApproved: true, poNote: "OK por WhatsApp 13 nov 14:02" }, d);
    expect(r).toEqual({ ok: true, result: "captured", centavos: 150000 });
    expect(log).toHaveBeenCalledWith(expect.stringContaining("OK por WhatsApp 13 nov 14:02"));
    log.mockRestore();
  });
  it("REQ-3483: sin confirmación y sin OK del PO no cobra", async () => {
    const d = deps();
    expect(await settleHold({ ref: held.request.ref, action: "capture" }, d)).toEqual({ ok: false, code: "invalid" });
    expect(d.capture).not.toHaveBeenCalled();
  });
  it("REQ-3483: el monto a capturar nunca pasa de lo retenido", async () => {
    const d = deps();
    expect(await settleHold({ ref: held.request.ref, action: "capture", poApproved: true, captureCentavos: 150001 }, d)).toEqual({ ok: false, code: "invalid" });
    const ok = await settleHold({ ref: held.request.ref, action: "capture", poApproved: true, captureCentavos: 120000 }, d);
    expect(ok).toEqual({ ok: true, result: "captured", centavos: 120000 });
    expect(d.capture).toHaveBeenCalledWith("pi_h1", 120000, "capture_pay_h1");
  });
  it("REQ-3483: repetir el cobro (ya pagado) no duplica correos", async () => {
    const d = deps({ markCaptured: vi.fn(async () => false) });
    const r = await settleHold({ ref: held.request.ref, action: "capture", confirmation: same }, d);
    expect(r).toEqual({ ok: true, result: "captured", centavos: 150000, duplicate: true });
    expect(d.sendCustomer).not.toHaveBeenCalled();
    expect(d.setRequestStatus).not.toHaveBeenCalled();
  });
  it("REQ-3483: si Stripe falla no cambia nada", async () => {
    const d = deps({ capture: vi.fn(async () => { throw new Error("Stripe 400"); }) });
    expect(await settleHold({ ref: held.request.ref, action: "capture", confirmation: same }, d)).toEqual({ ok: false, code: "stripe_error" });
    expect(d.markCaptured).not.toHaveBeenCalled();
    expect(d.sendCustomer).not.toHaveBeenCalled();
  });
});

describe("settleHold: liberar", () => {
  it("REQ-3483: libera la retención sin cargo, cierra la solicitud y avisa al cliente", async () => {
    const d = deps();
    const r = await settleHold({ ref: held.request.ref, action: "release", reason: "sin lugar" }, d);
    expect(r).toEqual({ ok: true, result: "released", centavos: 150000 });
    expect(d.cancel).toHaveBeenCalledWith("pi_h1", "release_pay_h1");
    expect(d.markReleased).toHaveBeenCalledWith("pay_h1");
    expect(d.setRequestStatus).toHaveBeenCalledWith("req_1", "closed");
    const mail = (d.sendCustomer as ReturnType<typeof vi.fn>).mock.calls[0][0];
    expect(mail.text).toContain("sin cargo");
    expect((d.sendTeam as ReturnType<typeof vi.fn>).mock.calls[0][0].text).toContain("sin lugar");
  });
  it("REQ-3483: liberar no necesita confirmación ni OK del PO (no se toma dinero)", async () => {
    const d = deps();
    expect((await settleHold({ ref: held.request.ref, action: "release" }, d)).ok).toBe(true);
  });
  it("REQ-3483: liberar dos veces no duplica correos", async () => {
    const d = deps({ markReleased: vi.fn(async () => false) });
    expect(await settleHold({ ref: held.request.ref, action: "release" }, d)).toEqual({ ok: true, result: "released", centavos: 150000, duplicate: true });
    expect(d.sendCustomer).not.toHaveBeenCalled();
  });
});

describe("settleHold: puertas", () => {
  it("REQ-3483: con la bandera apagada no hace nada", async () => {
    const d = deps({ enabled: false });
    expect(await settleHold({ ref: held.request.ref, action: "release" }, d)).toEqual({ ok: false, code: "disabled" });
    expect(d.findHeld).not.toHaveBeenCalled();
  });
  it("REQ-3483: sin una retención vigente para ese folio devuelve not_held", async () => {
    const d = deps({ findHeld: vi.fn(async () => null) });
    expect(await settleHold({ ref: "SOL-X", action: "capture", poApproved: true }, d)).toEqual({ ok: false, code: "not_held" });
  });
  it("REQ-3483: una retención sin PaymentIntent no se puede cobrar", async () => {
    const d = deps({ findHeld: vi.fn(async () => ({ ...held, payment: { ...held.payment, paymentIntent: null } })) });
    expect(await settleHold({ ref: held.request.ref, action: "capture", poApproved: true }, d)).toEqual({ ok: false, code: "invalid" });
  });
});

describe("settleHold: «Confirmo» válido del proveedor por el enlace (gate C)", () => {
  const grande: HeldPayment = { ...held, payment: { ...held.payment, amountCentavos: 4_500_000, originalAmount: 45_000 } };

  it("REQ-11317: sin la opción explícita, $20,000 o más sigue pidiendo el OK del PO (/api/agente/cobro no cambia)", async () => {
    const d = deps({ findHeld: vi.fn(async () => grande) });
    const r = await settleHold({ ref: held.request.ref, action: "capture", confirmation: { ...same, amount: 45_000 } }, d);
    expect(r).toEqual({ ok: false, code: "needs_po", reasons: ["amount_over_limit"] });
    expect(d.capture).not.toHaveBeenCalled();
  });

  it("REQ-11317: con confirmadoPorEnlace (número del proveedor) captura todo lo retenido SIN tope de monto", async () => {
    const log = vi.spyOn(console, "info").mockImplementation(() => undefined);
    const d = deps({ findHeld: vi.fn(async () => grande) });
    const r = await settleHold({ ref: held.request.ref, action: "capture", confirmadoPorEnlace: { numero: "EX-4471" } }, d);
    expect(r).toEqual({ ok: true, result: "captured", centavos: 4_500_000 });
    expect(d.capture).toHaveBeenCalledWith("pi_h1", 4_500_000, "capture_pay_h1");
    expect(log).toHaveBeenCalledWith(expect.stringContaining("EX-4471"));
    log.mockRestore();
  });

  it("REQ-11317: confirmadoPorEnlace sin número no cobra", async () => {
    const d = deps();
    expect(await settleHold({ ref: held.request.ref, action: "capture", confirmadoPorEnlace: { numero: "  " } }, d)).toEqual({ ok: false, code: "invalid" });
    expect(d.capture).not.toHaveBeenCalled();
  });
});

describe("settleHold: voucher del proveedor al cobrar con el OK del PO (REQ-11346)", () => {
  const voucher = { subject: "Tu reserva está confirmada · OX2528", html: "<p>voucher</p>", text: "voucher OX2528" };
  it("REQ-11346: needs_po de Tangol cobrado desde el panel → el cliente recibe el voucher, no el correo genérico", async () => {
    const voucherCliente = vi.fn(async () => voucher);
    const d = deps({ voucherCliente });
    const r = await settleHold({ ref: held.request.ref, action: "capture", poApproved: true, poNote: "gestor (ADMIN)" }, d);
    expect(r).toEqual({ ok: true, result: "captured", centavos: 150000 });
    expect(voucherCliente).toHaveBeenCalledWith(held.request.ref, 150000);
    expect(d.sendCustomer).toHaveBeenCalledTimes(1);
    expect((d.sendCustomer as ReturnType<typeof vi.fn>).mock.calls[0][0]).toEqual({ to: "ana@example.com", ...voucher });
    expect(d.sendTeam).toHaveBeenCalledTimes(1);
  });
  it("REQ-11346: sin reserva confirmada del proveedor (null) o si el voucher falla, sale el correo de siempre", async () => {
    for (const voucherCliente of [vi.fn(async () => null), vi.fn(async () => { throw new Error("db"); })]) {
      const d = deps({ voucherCliente });
      await settleHold({ ref: held.request.ref, action: "capture", poApproved: true }, d);
      expect((d.sendCustomer as ReturnType<typeof vi.fn>).mock.calls[0][0].subject).toContain("Recibimos tu pago");
    }
  });
  it("REQ-11346: el cobro automático (sin OK del PO) no cambia: el voucher lo manda el orquestador de Tangol", async () => {
    const voucherCliente = vi.fn(async () => voucher);
    const d = deps({ voucherCliente });
    await settleHold({ ref: held.request.ref, action: "capture", confirmation: same }, d);
    expect(voucherCliente).not.toHaveBeenCalled();
    expect((d.sendCustomer as ReturnType<typeof vi.fn>).mock.calls[0][0].subject).toContain("Recibimos tu pago");
  });
});

describe("REQ-11536: Stripe ya cobró y D1 falla al anotarlo (dishonest-code HIGH-002)", () => {
  const sinEspera = async () => {};
  it("REQ-11536: un fallo pasajero de D1 al anotar el cobro se reintenta y todo sigue normal", async () => {
    const d = deps({ sleep: sinEspera, markCaptured: vi.fn().mockRejectedValueOnce(new Error("D1 DB is overloaded")).mockResolvedValueOnce(true) });
    const r = await settleHold({ ref: held.request.ref, action: "capture", confirmation: same }, d);
    expect(r).toEqual({ ok: true, result: "captured", centavos: 150000 });
    expect(d.markCaptured).toHaveBeenCalledTimes(2);
  });

  it("REQ-11536: si D1 sigue caída, el resultado dice la verdad (cobrado), el cliente recibe su correo y el PO un aviso para anotarlo", async () => {
    const d = deps({ sleep: sinEspera, markCaptured: vi.fn(async () => { throw new Error("D1 DB is overloaded"); }) });
    const r = await settleHold({ ref: held.request.ref, action: "capture", confirmation: same }, d);
    expect(r).toMatchObject({ ok: true, result: "captured", centavos: 150000, sinAnotar: true });
    expect(d.markCaptured).toHaveBeenCalledTimes(3);
    expect(d.sendCustomer).toHaveBeenCalledTimes(1);
    const avisos = (d.sendTeam as ReturnType<typeof vi.fn>).mock.calls.map((c) => (c[0] as { subject: string; text: string }));
    expect(avisos.some((m) => /sin anotar/i.test(m.subject) && m.text.includes("pi_h1") && m.text.includes(held.request.ref))).toBe(true);
  });
});

describe("REQ-11658: una falla pasajera de Stripe al capturar no deja la tarjeta retenida con la reserva hecha", () => {
  const sinEspera = async () => {};
  it("REQ-11658: se reintenta con la MISMA llave de idempotencia y se cobra una sola vez", async () => {
    const d = deps({ sleep: sinEspera, capture: vi.fn().mockRejectedValueOnce(new Error("Stripe 503")).mockResolvedValueOnce(undefined) });
    const r = await settleHold({ ref: held.request.ref, action: "capture", confirmation: same }, d);
    expect(r).toEqual({ ok: true, result: "captured", centavos: 150000 });
    const llamadas = (d.capture as ReturnType<typeof vi.fn>).mock.calls;
    expect(llamadas).toHaveLength(2);
    expect(llamadas[0][2]).toBe(llamadas[1][2]);
  });

  it("REQ-11658: si Stripe sigue fallando tras 3 intentos, stripe_error como antes", async () => {
    const d = deps({ sleep: sinEspera, capture: vi.fn(async () => { throw new Error("Stripe 503"); }) });
    expect(await settleHold({ ref: held.request.ref, action: "capture", confirmation: same }, d)).toEqual({ ok: false, code: "stripe_error" });
    expect(d.capture).toHaveBeenCalledTimes(3);
  });
});
