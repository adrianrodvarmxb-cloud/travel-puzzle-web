import { describe, it, expect, vi } from "vitest";
import { createPaymentLink, handleStripeWebhook, type LinkDeps, type WebhookDeps, type PaymentRow } from "./service";

const request = { id: "req_1", ref: "TP-ABC", tripTitle: "Machu Picchu 2D", email: "ana@example.com", firstName: "Ana", language: "es" };

function linkDeps(over: Partial<LinkDeps> = {}): LinkDeps & { rows: PaymentRow[] } {
  const rows: PaymentRow[] = [];
  return {
    rows,
    enabled: true,
    now: new Date("2026-11-05T17:00:00Z"),
    cushionPct: 3,
    siteUrl: "https://travelpuzzle.com.mx",
    logoUrl: "https://travelpuzzle.com.mx/brand/logo-tp-oscuro.png",
    newId: () => "pay_new",
    findRequest: vi.fn(async (id: string) => (id === "req_1" ? request : null)),
    getRates: vi.fn(async () => ({ USD: 18.5, EUR: 20, date: "05/11/2026" })),
    listPending: vi.fn(async () => [] as { id: string; sessionId: string }[]),
    expireSession: vi.fn(async () => undefined),
    markReplaced: vi.fn(async () => undefined),
    createSession: vi.fn(async () => ({ id: "cs_new", url: "https://checkout.stripe.com/c/pay/cs_new" })),
    insertPayment: vi.fn(async (r: PaymentRow) => { rows.push(r); }),
    setRequestStatus: vi.fn(async () => undefined),
    sendCustomer: vi.fn(async () => "msg"),
    ...over,
  };
}

describe("createPaymentLink", () => {
  it("REQ-159: crea Checkout, guarda el pago pendiente, marca Cotizada y manda el enlace", async () => {
    const d = linkDeps();
    const r = await createPaymentLink({ requestId: "req_1", amount: 100, currency: "USD", kind: "anticipo" }, d);
    expect(r).toEqual({ ok: true, url: "https://checkout.stripe.com/c/pay/cs_new", centavos: 190600 });
    const params = (d.createSession as ReturnType<typeof vi.fn>).mock.calls[0][0] as Record<string, string>;
    expect(params["metadata[payment_id]"]).toBe("pay_new");
    expect(params["line_items[0][price_data][unit_amount]"]).toBe("190600");
    expect(d.rows[0]).toMatchObject({
      id: "pay_new", requestId: "req_1", kind: "anticipo", amountCentavos: 190600, currency: "MXN",
      originalAmount: 100, originalCurrency: "USD", fxRate: 18.5, fxCushionPct: 3,
      stripeSessionId: "cs_new", status: "pending",
    });
    expect(d.setRequestStatus).toHaveBeenCalledWith("req_1", "quoted");
    const mail = (d.sendCustomer as ReturnType<typeof vi.fn>).mock.calls[0][0];
    expect(mail.to).toBe("ana@example.com");
    expect(mail.html).toContain("https://checkout.stripe.com/c/pay/cs_new");
    expect(mail.text).toContain("24 horas");
  });

  it("REQ-11766: si el correo del enlace falla, el resultado lo dice y trae el enlace", async () => {
    const d = linkDeps({ sendCustomer: vi.fn(async () => { throw new Error("Resend 500"); }) });
    expect(await createPaymentLink({ requestId: "req_1", amount: 5000, currency: "MXN", kind: "total" }, d))
      .toEqual({ ok: true, url: "https://checkout.stripe.com/c/pay/cs_new", centavos: 500000, sinCorreo: true });
  });

  it("REQ-119: el registro guarda monto, moneda original, tipo de cambio, colchón, sesión y vencimiento de 24 h", async () => {
    const d = linkDeps();
    await createPaymentLink({ requestId: "req_1", amount: 50, currency: "EUR", kind: "liquidacion" }, d);
    const row = d.rows[0];
    expect(row).toMatchObject({ kind: "liquidacion", amountCentavos: 103000, currency: "MXN", originalAmount: 50, originalCurrency: "EUR", fxRate: 20, fxCushionPct: 3, stripeSessionId: "cs_new", status: "pending" });
    const hours = (row.expiresAt.getTime() - d.now.getTime()) / 3_600_000;
    expect(hours).toBeGreaterThan(23.9);
    expect(hours).toBeLessThanOrEqual(24);
    const mxn = linkDeps();
    await createPaymentLink({ requestId: "req_1", amount: 5000, currency: "MXN", kind: "total" }, mxn);
    expect(mxn.rows[0]).toMatchObject({ fxRate: null, fxCushionPct: 0, amountCentavos: 500000 });
  });

  it("REQ-116: reenviar vence los enlaces pendientes anteriores antes de crear el nuevo", async () => {
    const order: string[] = [];
    const d = linkDeps({
      listPending: vi.fn(async () => [{ id: "pay_old", sessionId: "cs_old" }]),
      expireSession: vi.fn(async () => { order.push("expire"); }),
      markReplaced: vi.fn(async () => { order.push("replaced"); }),
      createSession: vi.fn(async () => { order.push("create"); return { id: "cs_new", url: "u" }; }),
    });
    await createPaymentLink({ requestId: "req_1", amount: 5000, currency: "MXN", kind: "total" }, d);
    expect(d.expireSession).toHaveBeenCalledWith("cs_old");
    expect(d.markReplaced).toHaveBeenCalledWith("pay_old");
    expect(order).toEqual(["expire", "replaced", "create"]);
  });

  it("REQ-116: si el enlace viejo ya no se puede vencer (ya venció), se marca reemplazado y se sigue", async () => {
    const d = linkDeps({
      listPending: vi.fn(async () => [{ id: "pay_old", sessionId: "cs_old" }]),
      expireSession: vi.fn(async () => { throw new Error("already expired"); }),
    });
    const r = await createPaymentLink({ requestId: "req_1", amount: 5000, currency: "MXN", kind: "total" }, d);
    expect(r.ok).toBe(true);
    expect(d.markReplaced).toHaveBeenCalledWith("pay_old");
  });

  it("REQ-118: con la bandera apagada no hace nada", async () => {
    const d = linkDeps({ enabled: false });
    expect(await createPaymentLink({ requestId: "req_1", amount: 5000, currency: "MXN", kind: "total" }, d)).toEqual({ ok: false, code: "disabled" });
    expect(d.createSession).not.toHaveBeenCalled();
  });

  it("REQ-115: sin tipo de cambio o monto bajo no se genera enlace", async () => {
    const noFx = linkDeps({ getRates: vi.fn(async () => null) });
    expect(await createPaymentLink({ requestId: "req_1", amount: 100, currency: "USD", kind: "total" }, noFx)).toEqual({ ok: false, code: "no_fx" });
    const low = linkDeps();
    expect(await createPaymentLink({ requestId: "req_1", amount: 5, currency: "MXN", kind: "total" }, low)).toEqual({ ok: false, code: "invalid_amount" });
    expect(noFx.createSession).not.toHaveBeenCalled();
    expect(low.createSession).not.toHaveBeenCalled();
  });

  it("REQ-159: solicitud inexistente → not_found, sin tocar Stripe", async () => {
    const d = linkDeps();
    expect(await createPaymentLink({ requestId: "nope", amount: 5000, currency: "MXN", kind: "total" }, d)).toEqual({ ok: false, code: "not_found" });
    expect(d.createSession).not.toHaveBeenCalled();
  });

  it("REQ-159: si Stripe falla no se guarda nada ni se manda correo", async () => {
    const d = linkDeps({ createSession: vi.fn(async () => { throw new Error("stripe 500"); }) });
    expect(await createPaymentLink({ requestId: "req_1", amount: 5000, currency: "MXN", kind: "total" }, d)).toEqual({ ok: false, code: "stripe_error" });
    expect(d.rows).toHaveLength(0);
    expect(d.sendCustomer).not.toHaveBeenCalled();
  });
});

describe("handleStripeWebhook", () => {
  const paidEvent = JSON.stringify({
    type: "checkout.session.completed",
    data: { object: { id: "cs_1", payment_status: "paid", amount_total: 190600, currency: "mxn", payment_intent: "pi_1", metadata: { payment_id: "pay_1" } } },
  });
  const payment = { id: "pay_1", requestId: "req_1", kind: "anticipo" as const, amountCentavos: 190600 };

  function whDeps(over: Partial<WebhookDeps> = {}): WebhookDeps {
    return {
      enabled: true,
      secret: "whsec_x",
      now: new Date("2026-11-05T17:00:00Z"),
      siteUrl: "https://travelpuzzle.com.mx",
      logoUrl: "https://travelpuzzle.com.mx/brand/logo-tp-oscuro.png",
      verify: vi.fn(async () => true),
      markPaid: vi.fn(async () => payment),
      markExpired: vi.fn(async () => undefined),
      findRequest: vi.fn(async () => request),
      setRequestStatus: vi.fn(async () => undefined),
      sendCustomer: vi.fn(async () => "m"),
      sendTeam: vi.fn(async () => "m"),
      ...over,
    };
  }

  it("REQ-117: firma inválida → invalid, sin tocar nada", async () => {
    const d = whDeps({ verify: vi.fn(async () => false) });
    expect(await handleStripeWebhook(paidEvent, "t=1,v1=x", d)).toBe("invalid");
    expect(d.markPaid).not.toHaveBeenCalled();
  });

  it("REQ-117: pago completado → pagado, solicitud Pagada y correos a cliente y equipo", async () => {
    const d = whDeps();
    expect(await handleStripeWebhook(paidEvent, "sig", d)).toBe("paid");
    expect(d.markPaid).toHaveBeenCalledWith("pay_1", { sessionId: "cs_1", paymentIntent: "pi_1", amountCentavos: 190600, paidAt: d.now });
    expect(d.setRequestStatus).toHaveBeenCalledWith("req_1", "paid");
    expect(d.sendCustomer).toHaveBeenCalledTimes(1);
    expect(d.sendTeam).toHaveBeenCalledTimes(1);
    const team = (d.sendTeam as ReturnType<typeof vi.fn>).mock.calls[0][0];
    expect(team.subject).toContain("TP-ABC");
  });

  it("REQ-3523: el correo de pago al cliente lleva la constancia con el RNT de los términos publicados y las ligas al contrato y al aviso", async () => {
    const d = whDeps({ findRequest: vi.fn(async () => ({ ...request, date: "2027-04-01", adults: 2, children: 1, infants: 0 })) });
    await handleStripeWebhook(paidEvent, "sig", d);
    const mail = (d.sendCustomer as ReturnType<typeof vi.fn>).mock.calls[0][0];
    expect(mail.text).toContain("Constancia de contratación");
    expect(mail.text).toContain("Registro Nacional de Turismo No. 0410005dffc63"); // REQ-10980: RNT vigente
    expect(mail.text).toContain("Contrato de adhesión registrado ante Profeco No. 6635-2023: https://travelpuzzle.com.mx/contrato-de-adhesion"); // REQ-11242
    expect(mail.text).toContain("2 adultos, 1 niño");
    expect(mail.text).toContain("https://travelpuzzle.com.mx/terminos");
  });

  it("REQ-10794: el correo de pago al cliente nombra al operador de la reserva («Servicio operado en destino por: X») una sola vez", async () => {
    const d = whDeps({ findRequest: vi.fn(async () => ({ ...request, date: "2027-04-01", adults: 2, operador: "Inca World Peru" })) });
    await handleStripeWebhook(paidEvent, "sig", d);
    const mail = (d.sendCustomer as ReturnType<typeof vi.fn>).mock.calls[0][0];
    expect(mail.text).toContain("Servicio operado en destino por: Inca World Peru");
    expect(mail.text.split("Servicio operado en destino por").length - 1).toBe(1);
    expect(mail.html).toContain("Inca World Peru");
  });

  it("REQ-11553: con vuelo interno en el viaje, el correo de pago al cliente trae la liga de AirHelp", async () => {
    const d = whDeps({ findRequest: vi.fn(async () => ({ ...request, vueloInterno: true })) });
    await handleStripeWebhook(paidEvent, "sig", d);
    expect((d.sendCustomer as ReturnType<typeof vi.fn>).mock.calls[0][0].html).toContain("data-reclamo");
  });

  it("REQ-10794: sin operador en la reserva, el correo no inventa la leyenda", async () => {
    const d = whDeps();
    await handleStripeWebhook(paidEvent, "sig", d);
    expect((d.sendCustomer as ReturnType<typeof vi.fn>).mock.calls[0][0].text).not.toContain("Servicio operado en destino por");
  });

  it("REQ-117: aviso repetido (ya pagado) no duplica correos", async () => {
    const d = whDeps({ markPaid: vi.fn(async () => null) });
    expect(await handleStripeWebhook(paidEvent, "sig", d)).toBe("duplicate");
    expect(d.sendCustomer).not.toHaveBeenCalled();
    expect(d.setRequestStatus).not.toHaveBeenCalled();
  });

  it("REQ-117: sesión vencida → vencido", async () => {
    const d = whDeps();
    const ev = JSON.stringify({ type: "checkout.session.expired", data: { object: { id: "cs_1", metadata: { payment_id: "pay_1" } } } });
    expect(await handleStripeWebhook(ev, "sig", d)).toBe("expired");
    expect(d.markExpired).toHaveBeenCalledWith("pay_1");
  });

  it("REQ-118: con la bandera apagada → disabled", async () => {
    const d = whDeps({ enabled: false });
    expect(await handleStripeWebhook(paidEvent, "sig", d)).toBe("disabled");
    expect(d.verify).not.toHaveBeenCalled();
  });

  it("REQ-117: cuerpo que no es JSON tras firma válida → ignored", async () => {
    expect(await handleStripeWebhook("no-json", "sig", whDeps())).toBe("ignored");
  });

  it("REQ-3419: la compra directa manda su boleto y se omite el correo genérico; el equipo sí recibe aviso", async () => {
    const afterPaid = vi.fn(async () => true);
    const d = whDeps({ afterPaid });
    expect(await handleStripeWebhook(paidEvent, "sig", d)).toBe("paid");
    expect(afterPaid).toHaveBeenCalledWith("req_1");
    expect(d.sendCustomer).not.toHaveBeenCalled();
    expect(d.sendTeam).toHaveBeenCalledTimes(1);
  });

  it("REQ-3419: si el gancho no es de compra directa (o falla), todo sigue como antes", async () => {
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    for (const afterPaid of [vi.fn(async () => false), vi.fn(async () => Promise.reject(new Error("x")))]) {
      const d = whDeps({ afterPaid });
      expect(await handleStripeWebhook(paidEvent, "sig", d)).toBe("paid");
      expect(d.sendCustomer).toHaveBeenCalledTimes(1);
    }
    err.mockRestore();
  });

  it("REQ-3419: al vencer la sesión se llama al gancho para liberar el apartado", async () => {
    const afterExpired = vi.fn(async () => "released");
    const ev = JSON.stringify({ type: "checkout.session.expired", data: { object: { id: "cs_1", metadata: { payment_id: "pay_1" } } } });
    expect(await handleStripeWebhook(ev, "sig", whDeps({ afterExpired }))).toBe("expired");
    expect(afterExpired).toHaveBeenCalledWith("pay_1");
  });

  const ev = JSON.stringify({ type: "checkout.session.completed", data: { object: { id: "cs_v1", mode: "payment", payment_status: "unpaid", payment_intent: "pi_v1", metadata: { folio: "TPV-1", uso: "mismo_viaje" } } } });
  it("REQ-11701: la autorización se registra una vez, sin tocar pagos ni solicitudes", async () => {
    const autorizoViaje = vi.fn(async () => true);
    const d = whDeps({ autorizoViaje });
    expect(await handleStripeWebhook(ev, "sig", d)).toBe("authorized");
    expect(autorizoViaje).toHaveBeenCalledWith({ type: "autorizado", folio: "TPV-1", sessionId: "cs_v1", paymentIntent: "pi_v1" });
    expect(d.markPaid).not.toHaveBeenCalled();
    expect(d.setRequestStatus).not.toHaveBeenCalled();
  });
  it("REQ-11701: aviso repetido = duplicate; sin el gancho = ignored", async () => {
    expect(await handleStripeWebhook(ev, "sig", whDeps({ autorizoViaje: vi.fn(async () => false) }))).toBe("duplicate");
    expect(await handleStripeWebhook(ev, "sig", whDeps())).toBe("ignored");
  });

  const evPieza = JSON.stringify({ type: "checkout.session.completed", data: { object: { id: "cs_p1", mode: "payment", payment_status: "paid", payment_intent: "pi_link1", metadata: { uso: "pieza_carrito", folio: "TPV-20261221-9F3A1C2B", pieza: "raj8|2027-03-10" } } } });
  it("REQ-11701: el pago del enlace cierra el cargo de esa pieza, sin tocar pagos ni solicitudes", async () => {
    const piezaPagada = vi.fn(async () => true);
    const d = whDeps({ piezaPagada });
    expect(await handleStripeWebhook(evPieza, "sig", d)).toBe("paid");
    expect(piezaPagada).toHaveBeenCalledWith({ type: "pieza_pagada", folio: "TPV-20261221-9F3A1C2B", itemId: "raj8|2027-03-10", paymentIntent: "pi_link1" });
    expect(d.markPaid).not.toHaveBeenCalled();
    expect(d.setRequestStatus).not.toHaveBeenCalled();
  });
  it("REQ-11701: aviso repetido = duplicate; sin el gancho = ignored", async () => {
    expect(await handleStripeWebhook(evPieza, "sig", whDeps({ piezaPagada: vi.fn(async () => false) }))).toBe("duplicate");
    expect(await handleStripeWebhook(evPieza, "sig", whDeps())).toBe("ignored");
  });
});

describe("retención al solicitar (REQ-3482)", () => {
  it("REQ-3482: createPaymentLink con hold crea la sesión con captura manual, sin correo ni cambio de estado", async () => {
    const d = linkDeps();
    const r = await createPaymentLink({ requestId: "req_1", amount: 1500, currency: "MXN", kind: "total", hold: true }, d);
    expect(r).toEqual({ ok: true, url: "https://checkout.stripe.com/c/pay/cs_new", centavos: 150000 });
    const params = (d.createSession as ReturnType<typeof vi.fn>).mock.calls[0][0] as Record<string, string>;
    expect(params["payment_intent_data[capture_method]"]).toBe("manual");
    expect(d.rows[0]).toMatchObject({ kind: "total", amountCentavos: 150000, status: "pending" });
    expect(d.sendCustomer).not.toHaveBeenCalled();
    expect(d.setRequestStatus).not.toHaveBeenCalled();
  });

  it("REQ-11701: la pieza del carrito pasa guardarTarjeta a la sesión (casilla de Stripe; con cliente, su tarjeta)", async () => {
    const d = linkDeps();
    await createPaymentLink({ requestId: "req_1", amount: 1500, currency: "MXN", kind: "total", hold: true, guardarTarjeta: { customer: "cus_7" } }, d);
    const params = (d.createSession as ReturnType<typeof vi.fn>).mock.calls[0][0] as Record<string, string>;
    expect(params.customer).toBe("cus_7");
    expect(params["saved_payment_method_options[payment_method_save]"]).toBe("enabled");
  });

  const heldEvent = JSON.stringify({
    type: "checkout.session.completed",
    data: { object: { id: "cs_h1", payment_status: "unpaid", amount_total: 150000, currency: "mxn", payment_intent: "pi_h1", metadata: { payment_id: "pay_h1", hold: "1" } } },
  });
  const held = { id: "pay_h1", requestId: "req_1", kind: "total" as const, amountCentavos: 150000 };
  function whDeps(over: Partial<WebhookDeps> = {}): WebhookDeps {
    return {
      enabled: true, secret: "whsec_x", now: new Date("2026-11-13T18:00:00Z"), siteUrl: "https://travelpuzzle.com.mx",
      logoUrl: "https://travelpuzzle.com.mx/brand/logo-tp-oscuro.png",
      verify: vi.fn(async () => true),
      markPaid: vi.fn(async () => null), markExpired: vi.fn(async () => undefined),
      markHeld: vi.fn(async () => held),
      findRequest: vi.fn(async () => request), setRequestStatus: vi.fn(async () => undefined),
      sendCustomer: vi.fn(async () => "m"), sendTeam: vi.fn(async () => "m"),
      ...over,
    };
  }

  it("REQ-11701: PR 3b: la retención liga el cliente de Stripe a la cuenta solo si el pago salió de una cuenta con sesión", async () => {
    const conCuenta = JSON.stringify({ type: "checkout.session.completed", data: { object: { id: "cs_h1", amount_total: 150000, payment_intent: "pi_h1", customer: "cus_7", metadata: { payment_id: "pay_h1", hold: "1", user_id: "u1" } } } });
    const guardar = vi.fn(async () => undefined);
    await handleStripeWebhook(conCuenta, "sig", whDeps({ guardarClienteStripe: guardar }));
    expect(guardar).toHaveBeenCalledWith("u1", "cus_7");
    const sinCuenta = JSON.stringify({ type: "checkout.session.completed", data: { object: { id: "cs_h1", amount_total: 150000, payment_intent: "pi_h1", customer: "cus_7", metadata: { payment_id: "pay_h1", hold: "1" } } } });
    const g2 = vi.fn(async () => undefined);
    await handleStripeWebhook(sinCuenta, "sig", whDeps({ guardarClienteStripe: g2 }));
    expect(g2).not.toHaveBeenCalled();
  });

  it("REQ-10794: el correo de la retención nombra al operador de la reserva", async () => {
    const d = whDeps({ findRequest: vi.fn(async () => ({ ...request, operador: "Exotic Escapes" })) });
    await handleStripeWebhook(heldEvent, "sig", d);
    expect((d.sendCustomer as ReturnType<typeof vi.fn>).mock.calls[0][0].text).toContain("Servicio operado en destino por: Exotic Escapes");
  });

  it("REQ-3482: tarjeta retenida → pago retenido, solicitud 'held' y correos que dicen que NO se ha cobrado", async () => {
    const d = whDeps();
    expect(await handleStripeWebhook(heldEvent, "sig", d)).toBe("held");
    expect(d.markHeld).toHaveBeenCalledWith("pay_h1", { sessionId: "cs_h1", paymentIntent: "pi_h1", amountCentavos: 150000, heldAt: d.now });
    expect(d.markPaid).not.toHaveBeenCalled();
    expect(d.setRequestStatus).toHaveBeenCalledWith("req_1", "held");
    const mail = (d.sendCustomer as ReturnType<typeof vi.fn>).mock.calls[0][0];
    expect(mail.to).toBe("ana@example.com");
    expect(mail.text).toContain("no se cobra");
    expect(mail.subject).not.toContain("Recibimos tu pago");
    expect(d.sendTeam).toHaveBeenCalledTimes(1);
  });
  it("REQ-3482: aviso repetido de una retención no duplica correos", async () => {
    const d = whDeps({ markHeld: vi.fn(async () => null) });
    expect(await handleStripeWebhook(heldEvent, "sig", d)).toBe("duplicate");
    expect(d.sendCustomer).not.toHaveBeenCalled();
    expect(d.setRequestStatus).not.toHaveBeenCalled();
  });
  it("REQ-10566 / REQ-11336: con afterHeld, la reserva en línea va primero y después los correos de la retención (si no confirmó)", async () => {
    const order: string[] = [];
    const d = whDeps({
      sendCustomer: vi.fn(async () => { order.push("cliente"); return "m"; }),
      sendTeam: vi.fn(async () => { order.push("equipo"); return "m"; }),
      afterHeld: vi.fn(async () => { order.push("reserva"); }),
    });
    expect(await handleStripeWebhook(heldEvent, "sig", d)).toBe("held");
    expect(d.afterHeld).toHaveBeenCalledWith(request.ref);
    expect(order).toEqual(["reserva", "cliente", "equipo"]);
  });
  it("REQ-11336: si la reserva en línea confirmó y cobró, al cliente NO le llega «retuvimos tu tarjeta» (el voucher es el único correo); el equipo sí recibe su aviso", async () => {
    const d = whDeps({ afterHeld: vi.fn(async () => [{ ok: true, result: "captured", bookingConfirmation: "OX1" }, "enviada"]), avisoPOHeld: vi.fn(async () => undefined) });
    expect(await handleStripeWebhook(heldEvent, "sig", d)).toBe("held");
    expect(d.sendCustomer).not.toHaveBeenCalled();
    expect(d.sendTeam).toHaveBeenCalledTimes(1);
    expect(d.avisoPOHeld).not.toHaveBeenCalled();
  });
  it("REQ-11340: reservada en línea pero con el cobro pendiente del OK del PO → el cliente sí recibe «retuvimos» y al PO NO se le pide la reserva al proveedor", async () => {
    const d = whDeps({ afterHeld: vi.fn(async () => [{ ok: true, result: "needs_po", bookingConfirmation: "OX1", reasons: ["price_changed"] }]), avisoPOHeld: vi.fn(async () => undefined) });
    expect(await handleStripeWebhook(heldEvent, "sig", d)).toBe("held");
    expect(d.sendCustomer).toHaveBeenCalledTimes(1);
    expect(d.avisoPOHeld).not.toHaveBeenCalled();
  });
  it("REQ-11340: solicitud que no es de Tangol → todo como hoy: correo al cliente y aviso al PO", async () => {
    const d = whDeps({ afterHeld: vi.fn(async () => [{ ok: false, code: "not_tangol" }, "enviada"]), avisoPOHeld: vi.fn(async () => undefined) });
    expect(await handleStripeWebhook(heldEvent, "sig", d)).toBe("held");
    expect(d.sendCustomer).toHaveBeenCalledTimes(1);
    expect(d.avisoPOHeld).toHaveBeenCalledTimes(1);
  });
  it("REQ-10566: si la reserva tras la retención truena, el aviso sigue «held» (Stripe no reintenta en bucle)", async () => {
    const d = whDeps({ afterHeld: vi.fn(async () => { throw new Error("pasarela caída"); }) });
    expect(await handleStripeWebhook(heldEvent, "sig", d)).toBe("held");
    expect(d.sendCustomer).toHaveBeenCalledTimes(1);
  });
  it("REQ-11252: con avisoPOHeld, tras el correo al equipo se avisa al PO con el pago retenido", async () => {
    const order: string[] = [];
    const d = whDeps({
      sendTeam: vi.fn(async () => { order.push("equipo"); return "m"; }),
      avisoPOHeld: vi.fn(async () => { order.push("po"); }),
      afterHeld: vi.fn(async () => { order.push("reserva"); }),
    });
    expect(await handleStripeWebhook(heldEvent, "sig", d)).toBe("held");
    expect(d.avisoPOHeld).toHaveBeenCalledWith(expect.objectContaining({ requestId: expect.any(String), amountCentavos: expect.any(Number), heldAt: d.now }));
    expect(order).toEqual(["reserva", "equipo", "po"]);
  });
  it("REQ-11252: si el aviso al PO truena, la retención sigue «held» y la reserva se pide igual", async () => {
    const d = whDeps({ avisoPOHeld: vi.fn(async () => { throw new Error("puente caído"); }), afterHeld: vi.fn(async () => undefined) });
    expect(await handleStripeWebhook(heldEvent, "sig", d)).toBe("held");
    expect(d.afterHeld).toHaveBeenCalledTimes(1);
  });
  it("REQ-11252: aviso repetido de Stripe no vuelve a avisar al PO", async () => {
    const d = whDeps({ markHeld: vi.fn(async () => null), avisoPOHeld: vi.fn(async () => undefined) });
    expect(await handleStripeWebhook(heldEvent, "sig", d)).toBe("duplicate");
    expect(d.avisoPOHeld).not.toHaveBeenCalled();
  });
  it("REQ-10566: aviso repetido no pide la reserva otra vez", async () => {
    const d = whDeps({ markHeld: vi.fn(async () => null), afterHeld: vi.fn(async () => undefined) });
    expect(await handleStripeWebhook(heldEvent, "sig", d)).toBe("duplicate");
    expect(d.afterHeld).not.toHaveBeenCalled();
  });
  it("REQ-10566: el pago normal (no retenido) nunca pide la reserva de Tangol", async () => {
    const paid = JSON.stringify({ type: "checkout.session.completed", data: { object: { id: "cs_p", payment_status: "paid", amount_total: 150000, currency: "mxn", payment_intent: "pi_p", metadata: { payment_id: "pay_p" } } } });
    const d = whDeps({ markPaid: vi.fn(async () => held), afterHeld: vi.fn(async () => undefined) });
    expect(await handleStripeWebhook(paid, "sig", d)).toBe("paid");
    expect(d.afterHeld).not.toHaveBeenCalled();
  });
  it("REQ-3482: sin markHeld (retención sin conectar) el aviso se ignora y no toca nada", async () => {
    const d = whDeps({ markHeld: undefined });
    expect(await handleStripeWebhook(heldEvent, "sig", d)).toBe("ignored");
    expect(d.setRequestStatus).not.toHaveBeenCalled();
  });
  // REQ-11425 (REQ-10613): Stripe avisa reembolsos y liberaciones; el sitio solo los registra en el pago.
  const pagoRegistrado = { id: "pay_1", requestId: "req_1" };
  const refundEvent = (over: Record<string, unknown> = {}) => JSON.stringify({ type: "charge.refunded",
    data: { object: { id: "ch_1", object: "charge", amount: 190600, amount_refunded: 190600, refunded: true, payment_intent: "pi_1", metadata: { payment_id: "pay_1" }, ...over } } });
  const cancelEvent = JSON.stringify({ type: "payment_intent.canceled",
    data: { object: { id: "pi_h1", object: "payment_intent", status: "canceled", cancellation_reason: "automatic", metadata: { payment_id: "pay_h1", hold: "1" } } } });
  const sinEfectos = (d: WebhookDeps) => {
    expect(d.setRequestStatus).not.toHaveBeenCalled();
    expect(d.sendCustomer).not.toHaveBeenCalled();
    expect(d.sendTeam).not.toHaveBeenCalled();
    expect(d.markPaid).not.toHaveBeenCalled();
  };
  it("REQ-11425: reembolso total → el pago queda «refunded»; no cambia la solicitud ni manda correos", async () => {
    const d = whDeps({ markRefundedByStripe: vi.fn(async () => pagoRegistrado) });
    expect(await handleStripeWebhook(refundEvent(), "sig", d)).toBe("refunded");
    expect(d.markRefundedByStripe).toHaveBeenCalledWith({ paymentId: "pay_1", paymentIntent: "pi_1" });
    sinEfectos(d);
  });
  it("REQ-11425: reembolso ya registrado por el sitio (Mila o el gestor) → duplicate", async () => {
    const d = whDeps({ markRefundedByStripe: vi.fn(async () => null) });
    expect(await handleStripeWebhook(refundEvent(), "sig", d)).toBe("duplicate");
    sinEfectos(d);
  });
  it("REQ-11425: reembolso parcial → no cambia el estado del pago (sigue cobrado) y se responde refund_partial", async () => {
    const d = whDeps({ markRefundedByStripe: vi.fn(async () => pagoRegistrado) });
    expect(await handleStripeWebhook(refundEvent({ amount_refunded: 50000, refunded: false }), "sig", d)).toBe("refund_partial");
    expect(d.markRefundedByStripe).not.toHaveBeenCalled();
    sinEfectos(d);
  });
  it("REQ-11425: retención cancelada en Stripe → el pago queda «released»; no cambia la solicitud ni manda correos", async () => {
    const d = whDeps({ markReleasedByStripe: vi.fn(async () => ({ ...pagoRegistrado, id: "pay_h1" })) });
    expect(await handleStripeWebhook(cancelEvent, "sig", d)).toBe("released");
    expect(d.markReleasedByStripe).toHaveBeenCalledWith({ paymentId: "pay_h1", paymentIntent: "pi_h1" });
    sinEfectos(d);
  });
  it("REQ-11425: liberación ya registrada (o el pago no estaba retenido) → duplicate", async () => {
    const d = whDeps({ markReleasedByStripe: vi.fn(async () => null) });
    expect(await handleStripeWebhook(cancelEvent, "sig", d)).toBe("duplicate");
    sinEfectos(d);
  });
  it("REQ-11425: sin los ganchos de registro conectados, los avisos se ignoran y no tocan nada", async () => {
    const d = whDeps();
    expect(await handleStripeWebhook(refundEvent(), "sig", d)).toBe("ignored");
    expect(await handleStripeWebhook(cancelEvent, "sig", d)).toBe("ignored");
    sinEfectos(d);
  });
  it("REQ-11425: si guardar el registro truena, el error sube (Stripe reintenta) y no se manda nada", async () => {
    const d = whDeps({ markRefundedByStripe: vi.fn(async () => { throw new Error("d1"); }) });
    await expect(handleStripeWebhook(refundEvent(), "sig", d)).rejects.toThrow("d1");
    sinEfectos(d);
  });
});

describe("REQ-11641: una falla de la base después de marcar el pago no deja mudo el aviso", () => {
  const ev = (hold: boolean) => JSON.stringify({ type: "checkout.session.completed", data: { object: { id: "cs_1", amount_total: 150000, payment_status: "paid", payment_intent: "pi_1", metadata: { payment_id: "pay_1", ...(hold ? { hold: "1" } : {}) } } } });
  const pago = { id: "pay_1", requestId: "req_1", kind: "total" as const, amountCentavos: 150000, currency: "MXN", originalAmount: 1500, originalCurrency: "MXN" };
  const base = (over: Partial<WebhookDeps>): WebhookDeps => ({
    enabled: true, secret: "s", now: new Date("2026-12-23T00:00:00Z"), siteUrl: "https://t.example", logoUrl: "https://t.example/l.png",
    verify: vi.fn(async () => true), markPaid: vi.fn(async () => pago), markHeld: vi.fn(async () => pago), markExpired: vi.fn(async () => undefined),
    findRequest: vi.fn(async () => request), setRequestStatus: vi.fn(async () => undefined),
    sendCustomer: vi.fn(async () => "m"), sendTeam: vi.fn(async () => "m"), sleep: async () => undefined, ...over,
  });
  for (const hold of [true, false]) {
    const que = hold ? "retención" : "cobro";
    it(`REQ-11641: ${que}: si el estado de la solicitud no se guarda, se reintenta, se avisa al equipo y el cliente recibe su correo`, async () => {
      const d = base({ setRequestStatus: vi.fn(async () => { throw new Error("D1"); }) });
      expect(await handleStripeWebhook(ev(hold), "sig", d)).toBe(hold ? "held" : "paid");
      expect(d.setRequestStatus).toHaveBeenCalledTimes(3);
      expect(d.sendCustomer).toHaveBeenCalledOnce();
      const asuntos = vi.mocked(d.sendTeam).mock.calls.map((c) => (c[0] as { subject: string }).subject);
      expect(asuntos.some((s) => s.includes("sin anotar"))).toBe(true);
    });
    it(`REQ-11641: ${que}: si la solicitud no se puede leer, el equipo recibe el identificador del pago`, async () => {
      const d = base({ findRequest: vi.fn(async () => { throw new Error("D1"); }) });
      expect(await handleStripeWebhook(ev(hold), "sig", d)).toBe(hold ? "held" : "paid");
      expect(vi.mocked(d.sendTeam).mock.calls.map((c) => (c[0] as { text: string }).text).join()).toContain("pay_1");
      expect(d.sendCustomer).not.toHaveBeenCalled();
    });
  }
});
