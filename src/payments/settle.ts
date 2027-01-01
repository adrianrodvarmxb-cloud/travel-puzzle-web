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
    operador?: string | null;
    /** REQ-11553: el viaje trae vuelo interno. */
    vueloInterno?: boolean };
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
  /** REQ-12390: reserva bajo solicitud en revisión que se cierra al cobrar con OK del PO; true = el viajero ya recibió su comprobante. */
  confirmarAlCobrar?(ref: string): Promise<boolean>;
  /** REQ-11536: espera entre reintentos de D1 (inyectable en pruebas). */
  sleep?(ms: number): Promise<void>;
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
  | { ok: true; result: "captured" | "released"; centavos: number; duplicate?: true; /** REQ-11536: Stripe cobró pero D1 no lo anotó (se avisó al PO). */ sinAnotar?: true; /** REQ-11458: monto en la moneda del proveedor (cobro completo). */ original?: { amount: number; currency: string } | null }
  | { ok: false; code: "disabled" | "not_held" | "invalid" | "stripe_error" }
  | { ok: false; code: "needs_po"; reasons: NeedsPoReason[] };

// REQ-3483, REQ-11346
export async function settleHold(input: SettleInput, d: SettleDeps): Promise<SettleResult> {
  if (!d.enabled) return { ok: false, code: "disabled" };
  const h = await d.findHeld(input.ref);
  if (!h) return { ok: false, code: "not_held" };
  const { payment: p, request: r } = h;
  if (!p.paymentIntent) return { ok: false, code: "invalid" };
  const info = (centavos: number) => ({ ref: r.ref, tripTitle: r.tripTitle, firstName: r.firstName, kind: p.kind, centavos, logoUrl: d.logoUrl, whatsapp: d.whatsapp /* REQ-11178 */, operador: r.operador ?? null /* REQ-10794 */, vueloInterno: r.vueloInterno /* REQ-11553 */,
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
  // REQ-11658: la reserva ya está hecha; una falla pasajera de Stripe se reintenta con la misma llave de idempotencia
  // (Stripe no cobra dos veces). Solo si sigue fallando queda para el gestor.
  const intentoPI = p.paymentIntent;
  if ((await conReintentos(() => d.capture(intentoPI, centavos, `capture_${p.id}`), d.sleep, "Stripe al cobrar")) === FALLO) { console.error(`[pagos] cobrar ${r.ref}: Stripe falló 3 veces`); return { ok: false, code: "stripe_error" }; }
  // REQ-11536 (dishonest-code HIGH-002): el dinero ya se cobró; un fallo de D1 al anotarlo no puede convertirse en «no se
  // cobró». Se reintenta y, si D1 sigue caída, se dice la verdad (cobrado), se sigue con el cliente y se avisa al PO.
  const marcado = await conReintentos(() => d.markCaptured(p.id, { paidAt: d.now, amountCentavos: centavos }), d.sleep);
  if (marcado === false) return { ok: true, result: "captured", centavos, duplicate: true };
  const estado = marcado === FALLO ? FALLO : await conReintentos(() => d.setRequestStatus(r.id, "paid"), d.sleep);
  const sinAnotar = marcado === FALLO || estado === FALLO;
  if (sinAnotar) {
    console.error(`[pagos] COBRADO SIN ANOTAR ${r.ref} (${p.paymentIntent})`);
    const text = `Stripe cobró ${centavos / 100} MXN (${p.paymentIntent}) de la solicitud ${r.ref}, pero la base no lo pudo anotar tras 3 intentos. El cliente sí recibió su correo. Anota el pago (${p.id}) como pagado y la solicitud como «paid» en ${adminUrl}; no lo liberes ni lo vuelvas a cobrar.`;
    const html = `<p>${text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")}</p>`;
    await d.sendTeam({ subject: `Cobro sin anotar en la base: ${r.ref}`, text, html }).catch((e) => console.error(`[pagos] aviso sin anotar ${r.ref}:`, (e as Error).message));
  }
  // REQ-11346: needs_po cobrado por el PO con la reserva confirmada por el proveedor → el voucher, no el correo genérico.
  const voucher = poApproved && d.voucherCliente ? await d.voucherCliente(r.ref, centavos).catch((e) => { console.error(`[pagos] voucher ${r.ref}:`, (e as Error).message); return null; }) : null;
  // REQ-12390
  const conComprobante = poApproved && !voucher && d.confirmarAlCobrar ? await d.confirmarAlCobrar(r.ref).catch((e) => { console.error(`[pagos] confirmar ${r.ref}:`, (e as Error).message); return false; }) : false;
  if (!input.silenciarCliente && !conComprobante) await d.sendCustomer({ to: r.email, ...(voucher ?? buildPaidCustomerEmail(info(centavos))) }).catch((e) => console.error(`[pagos] correo cobrada ${r.ref}:`, (e as Error).message)); // REQ-11336
  await d.sendTeam(buildPaidTeamEmail(info(centavos), adminUrl)).catch((e) => console.error(`[pagos] aviso cobrada ${r.ref}:`, (e as Error).message));
  const original = info(centavos).original; // REQ-11458: solo si el proveedor cobra en otra moneda
  return { ok: true, result: "captured", centavos, ...(sinAnotar ? { sinAnotar: true as const } : {}), ...(original && original.currency !== "MXN" ? { original } : {}) };
}

export const FALLO = Symbol("fallo");
/** REQ-11536: 3 intentos (0, 0.3 y 0.9 s) para escrituras de D1 que pueden fallar de forma pasajera bajo carga. */
export async function conReintentos<T>(f: () => Promise<T>, sleep: (ms: number) => Promise<void> = (ms) => new Promise((r) => setTimeout(r, ms)), que = "D1"): Promise<T | typeof FALLO> {
  for (const espera of [0, 300, 900]) {
    if (espera) await sleep(espera);
    try { return await f(); } catch (e) { console.warn(`[pagos] reintento de ${que}:`, (e as Error).message); }
  }
  return FALLO;
}
