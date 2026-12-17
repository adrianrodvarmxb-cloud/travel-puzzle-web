/** Cobrar o liberar una retención al confirmar con el proveedor (REQ-3483). Dependencias por parámetro (I/O fuera). */
import { decideCapture, type NeedsPoReason, type ProviderConfirmation } from "./lib/settle";
import { MIN_CENTAVOS, type PaymentKind } from "./lib/checkout";
import type { AlternativasCorreo } from "@/acompanamiento/lib/alternativas";
import { buildPaidCustomerEmail, buildPaidTeamEmail, buildReleasedCustomerEmail, buildReleasedTeamEmail } from "./lib/email";

type Mail = { to: string; subject: string; html: string; text: string };

export interface HeldPayment {
  payment: { id: string; paymentIntent: string | null; amountCentavos: number; originalAmount: number; originalCurrency: string; kind: PaymentKind };
  request: { id: string; ref: string; tripTitle: string; email: string; firstName: string; date: string; adults: number; children: number; infants: number;
    /** REQ-10794: operador en destino de la reserva, si consta. */
    operador?: string | null };
}

export interface SettleDeps {
  enabled: boolean; now: Date; siteUrl: string; logoUrl: string;
  /** REQ-11178 REQ-11389: WhatsApp del sitio (WHATSAPP_NUMBER) para el botón de Mila en los correos al cliente. */
  whatsapp?: string;
  /** La retención vigente («held») de esa solicitud, por folio. */
  findHeld(ref: string): Promise<HeldPayment | null>;
  capture(paymentIntent: string, centavos: number, idempotencyKey: string): Promise<unknown>;
  cancel(paymentIntent: string, idempotencyKey: string): Promise<unknown>;
  /** Pasa de «held» a «paid» solo una vez; false si ya no estaba retenido. */
  markCaptured(paymentId: string, data: { paidAt: Date; amountCentavos: number }): Promise<boolean>;
  /** Pasa de «held» a «released» solo una vez; false si ya no estaba retenido. */
  markReleased(paymentId: string): Promise<boolean>;
  setRequestStatus(id: string, status: string): Promise<unknown>;
  sendCustomer(m: Mail): Promise<unknown>;
  sendTeam(m: Omit<Mail, "to">): Promise<unknown>;
  /** REQ-11360: alternativas de la misma ciudad y calendario de la misma ficha para el correo de «liberamos tu tarjeta»; opcional. */
  alternativas?(ref: string): Promise<AlternativasCorreo | null>;
  /**
   * REQ-11346: voucher del proveedor (Tangol con OctoBooking CONFIRMED) para el cobro con OK del PO; null si no hay.
   * Si existe, sustituye al correo genérico de cobro. Opcional: sin él, nada cambia.
   */
  voucherCliente?(ref: string, centavos: number): Promise<Omit<Mail, "to"> | null>;
}

export interface SettleInput {
  ref: string; action: "capture" | "release";
  confirmation?: ProviderConfirmation;
  /** El PO dio su OK (por WhatsApp a Mila, o desde el gestor). */
  poApproved?: boolean; poNote?: string;
  /** Cobrar menos de lo retenido (nunca más). */
  captureCentavos?: number;
  reason?: string;
  /**
   * REQ-11317 (gate C firmado, PO 11-12-2026 22:18 CDMX): el proveedor confirmó por su enlace firmado con número de
   * confirmación y datos iguales (src/reservas-proveedor/lib/estado.confirmar()). Cobra lo retenido SIN el tope de
   * $20,000 de decideCapture. Solo lo pasa src/reservas-proveedor (con cobroAuto=1); /api/agente/cobro no lo acepta.
   */
  confirmadoPorEnlace?: { numero: string };
  /** REQ-11336: la reserva en línea manda su propio voucher al cliente; no sale el «Recibimos tu pago… tu asesor» genérico. */
  silenciarCliente?: boolean;
}

export type SettleResult =
  | { ok: true; result: "captured" | "released"; centavos: number; duplicate?: true; /** REQ-11458: monto en la moneda del proveedor (cobro completo). */ original?: { amount: number; currency: string } | null }
  | { ok: false; code: "disabled" | "not_held" | "invalid" | "stripe_error" }
  | { ok: false; code: "needs_po"; reasons: NeedsPoReason[] };

// REQ-3483, REQ-11346
export async function settleHold(input: SettleInput, d: SettleDeps): Promise<SettleResult> {
  if (!d.enabled) return { ok: false, code: "disabled" };
  const h = await d.findHeld(input.ref);
  if (!h) return { ok: false, code: "not_held" };
  const { payment: p, request: r } = h;
  if (!p.paymentIntent) return { ok: false, code: "invalid" };
  const info = (centavos: number) => ({ ref: r.ref, tripTitle: r.tripTitle, firstName: r.firstName, kind: p.kind, centavos, logoUrl: d.logoUrl, whatsapp: d.whatsapp /* REQ-11178 */, operador: r.operador ?? null /* REQ-10794 */,
    // REQ-11458: «Equivale a …» solo si se cobra el monto completo (en un cobro parcial no hay equivalente exacto).
    original: centavos === p.amountCentavos && p.originalCurrency ? { amount: p.originalAmount, currency: p.originalCurrency } : null });
  const adminUrl = `${d.siteUrl}/admin/solicitudes`;

  if (input.action === "release") {
    try { await d.cancel(p.paymentIntent, `release_${p.id}`); } catch (e) { console.error(`[pagos] liberar ${r.ref}:`, (e as Error).message); return { ok: false, code: "stripe_error" }; }
    if (!(await d.markReleased(p.id))) return { ok: true, result: "released", centavos: p.amountCentavos, duplicate: true };
    await d.setRequestStatus(r.id, "closed");
    await d.sendCustomer({ to: r.email, ...buildReleasedCustomerEmail(info(p.amountCentavos), await d.alternativas?.(r.ref).catch(() => null)) }) /* REQ-11360 */.catch((e) => console.error(`[pagos] correo liberada ${r.ref}:`, (e as Error).message));
    await d.sendTeam(buildReleasedTeamEmail(info(p.amountCentavos), adminUrl, input.reason)).catch((e) => console.error(`[pagos] aviso liberada ${r.ref}:`, (e as Error).message));
    return { ok: true, result: "released", centavos: p.amountCentavos };
  }

  // Cobrar: sin OK del PO hace falta la confirmación del proveedor y que coincida.
  const poApproved = input.poApproved === true;
  if (input.confirmadoPorEnlace && !poApproved) {
    // REQ-11317: sin tope de monto; el cuadre de fecha, hora y personas ya lo hizo lib/estado.confirmar().
    const numero = input.confirmadoPorEnlace.numero?.trim();
    if (!numero) return { ok: false, code: "invalid" };
    console.info(`[pagos] cobro por «Confirmo» del proveedor ${r.ref}: ${numero}`);
  } else if (!poApproved) {
    if (!input.confirmation) return { ok: false, code: "invalid" };
    const decision = decideCapture({ date: r.date, adults: r.adults, children: r.children, infants: r.infants, amount: p.originalAmount, currency: p.originalCurrency, heldCentavos: p.amountCentavos }, input.confirmation, false);
    if (decision.action === "needs_po") return { ok: false, code: "needs_po", reasons: decision.reasons };
  } else {
    console.info(`[pagos] cobro con OK del PO ${r.ref}: ${input.poNote ?? "sin nota"}`);
  }
  const centavos = input.captureCentavos ?? p.amountCentavos;
  if (!Number.isInteger(centavos) || centavos < MIN_CENTAVOS || centavos > p.amountCentavos) return { ok: false, code: "invalid" };
  try { await d.capture(p.paymentIntent, centavos, `capture_${p.id}`); } catch (e) { console.error(`[pagos] cobrar ${r.ref}:`, (e as Error).message); return { ok: false, code: "stripe_error" }; }
  if (!(await d.markCaptured(p.id, { paidAt: d.now, amountCentavos: centavos }))) return { ok: true, result: "captured", centavos, duplicate: true };
  await d.setRequestStatus(r.id, "paid");
  // REQ-11346: needs_po cobrado por el PO con la reserva confirmada por el proveedor → el voucher, no el correo genérico.
  const voucher = poApproved && d.voucherCliente ? await d.voucherCliente(r.ref, centavos).catch((e) => { console.error(`[pagos] voucher ${r.ref}:`, (e as Error).message); return null; }) : null;
  if (!input.silenciarCliente) await d.sendCustomer({ to: r.email, ...(voucher ?? buildPaidCustomerEmail(info(centavos))) }).catch((e) => console.error(`[pagos] correo cobrada ${r.ref}:`, (e as Error).message)); // REQ-11336
  await d.sendTeam(buildPaidTeamEmail(info(centavos), adminUrl)).catch((e) => console.error(`[pagos] aviso cobrada ${r.ref}:`, (e as Error).message));
  const original = info(centavos).original; // REQ-11458: solo si el proveedor cobra en otra moneda
  return { ok: true, result: "captured", centavos, ...(original && original.currency !== "MXN" ? { original } : {}) };
}
