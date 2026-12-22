/**
 * REQ-11192 / REQ-11193: ejecuta lo que decidió `decidirGestion` (cambio de fecha o cancelación pedidos por el titular a
 * Mila). Dependencias por parámetro (DIP): base, Stripe y correo. Cada paso de dinero va con llave de idempotencia y la marca
 * del pago es condicional, para que un reintento nunca libere ni reembolse dos veces.
 */
import type { PlanGestion, SolicitudGestion, PagoGestion } from "./lib/gestion";

type Mail = { to: string; subject: string; text: string; html: string };

export interface GestionDeps {
  updateRequest(id: string, data: { date?: string; time?: string; endDate?: string | null; status?: string; notes?: string }): Promise<unknown>;
  cancelHold(paymentIntent: string, idempotencyKey: string): Promise<unknown>;
  refund(paymentIntent: string, centavos: number, idempotencyKey: string): Promise<unknown>;
  expireSession(sessionId: string): Promise<unknown>;
  /** Cambia el estado del pago solo si sigue en `from`; false si ya cambió (reintento). */
  markPayment(id: string, from: string, to: string): Promise<boolean>;
  sendCustomer(m: Mail): Promise<unknown>;
  sendTeam(m: Omit<Mail, "to">): Promise<unknown>;
  /** Correo del proveedor de la ficha, o "" si no lo tiene. */
  sendProvider(m: Omit<Mail, "to">): Promise<unknown>;
  /** REQ-11213: deja la devolución del proveedor como pedida (o sin devolución) en "ProviderSettlement". */
  registrarDevolucion?(requestId: string, estado: "devolucion_pedida" | "sin_devolucion", nota: string): Promise<unknown>;
  /**
   * REQ-11348, REQ-11349, REQ-11352: la solicitud al proveedor (src/reservas-proveedor/gestion-cliente.ts): al cancelar la
   * invalida y le avisa por su canal autorizado; al cambiar de fecha pide la nueva. Con ella, `sendProvider` ya no se usa
   * (el correo comercial no es canal autorizado). Devuelve una línea para el aviso al equipo.
   */
  proveedor?: {
    cancelar(s: SolicitudGestion, p: { pedirDevolucion: boolean }): Promise<string>;
    cambiarFecha(s: SolicitudGestion, nueva: { fecha: string; hora: string | null; endDate: string | null }): Promise<string>;
  };
}

export interface Titular { email: string; firstName: string; notes: string; language?: string }
export type ResultadoGestion = { ok: true; hecho: "cambiar_fecha" | "cancelar"; mensaje: string } | { ok: false; code: "stripe_error"; motivo: string };

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const mail = (subject: string, text: string) => ({ subject, text, html: text.split("\n").map((l) => `<p>${esc(l)}</p>`).join("") });
const quiet = async (label: string, p: () => Promise<unknown>) => { try { await p(); } catch (e) { console.error(`[gestion] ${label}:`, (e as Error).message); } };
const sello = (ahora: Date, t: string) => `[${ahora.toISOString().slice(0, 16)}Z Mila] ${t}`;

/**
 * REQ-11862: el correo al titular que no compró en español sale en inglés (como el mensaje de la ficha, REQ-10821).
 * `plan.mensaje` (español) es lo que Mila le repite en el chat; aquí se arma la versión del correo.
 */
// REQ-11862
export function mensajeEnIngles(plan: Extract<PlanGestion, { ok: true }>, s: SolicitudGestion): string {
  if (plan.tipo === "cambiar_fecha") return `Your change to ${plan.fecha}${plan.hora ? ` at ${plan.hora}` : ""} is free of charge: we have asked the operator and will confirm. Until then your booking stays on the original date (${s.date}${s.time ? ` at ${s.time}` : ""}); if there is no space on the new date, it stays on the original one.`;
  const d = plan.devolucion;
  return ["Your booking is cancelled.",
    plan.liberar.length ? "The hold on your card is released at no charge (your bank may take a few days to show it)." : "",
    d?.segunProveedor ? "The refund depends on the services and hotel in your booking: we have asked the operator to calculate it in writing." : "",
    d && d.pct > 0 ? `Under the operator's terms, a refund of up to ${d.pct}% applies. We have requested it.` : "",
    d && d.pct === 0 && !d.segunProveedor ? "Under the operator's terms, this cancellation has no refund." : "",
    d && (d.pct > 0 || d.segunProveedor) ? "It is paid back to your original payment method once the operator returns it, for the amount they return. We will let you know." : "",
  ].filter(Boolean).join(" ");
}

const correoTitular = (plan: Extract<PlanGestion, { ok: true }>, s: SolicitudGestion, t: Titular) => {
  if ((t.language ?? "es").slice(0, 2).toLowerCase() !== "es") {
    const asunto = plan.tipo === "cambiar_fecha" ? `We requested the new date for your booking ${s.ref}` : `Your booking ${s.ref} is cancelled`;
    return mail(asunto, `Hi ${t.firstName}:\n${mensajeEnIngles(plan, s)}\nTrip: ${s.tripTitle}. Reference: ${s.ref}.`);
  }
  const asunto = plan.tipo === "cambiar_fecha" ? `Pedimos el cambio de fecha de tu reserva ${s.ref}` : `Tu reserva ${s.ref} quedó cancelada`;
  return mail(asunto, `Hola ${t.firstName}:\n${plan.mensaje}\nViaje: ${s.tripTitle}. Folio: ${s.ref}.`);
};

// REQ-11192
export async function ejecutarGestion(plan: Extract<PlanGestion, { ok: true }>, s: SolicitudGestion, t: Titular, ahora: Date, d: GestionDeps): Promise<ResultadoGestion> {
  if (plan.tipo === "cambiar_fecha") {
    const antes = `${s.date}${s.time ? ` ${s.time}` : ""}`, despues = `${plan.fecha}${plan.hora ? ` ${plan.hora}` : ""}`;
    if (!d.proveedor) return cambioLegacy(plan, s, t, ahora, d, antes, despues); // LEGACY (REQ-11192), reversible
    // REQ-11349: «cambio pedido»: la fecha nueva NO se graba hasta que el proveedor confirme lugar (responder.ts la aplica);
    // si no hay lugar, la reserva se queda en la original. Solo la nota.
    const nota = sello(ahora, `Cambio de fecha pedido por el titular por WhatsApp: ${antes} → ${despues}. Pendiente de que el operador confirme lugar; la fecha original se conserva mientras tanto.`);
    await d.updateRequest(s.id, { notes: t.notes ? `${t.notes}\n${nota}` : nota });
    let linea = "";
    try { linea = await d.proveedor.cambiarFecha(s, { fecha: plan.fecha, hora: plan.hora || null, endDate: plan.endDate }); }
    catch (e) { linea = `PENDIENTE: pedirle el cambio al proveedor (${(e as Error).message}).`; }
    await quiet("correo cliente", () => d.sendCustomer({ to: t.email, ...correoTitular(plan, s, t) }));
    await quiet("aviso equipo", () => d.sendTeam(mail(`Mila pidió cambiar la fecha de ${s.ref}`, `${s.tripTitle}: ${antes} → ${despues} (pendiente de lugar; la fecha original sigue). ${linea}`)));
    return { ok: true, hecho: "cambiar_fecha", mensaje: plan.mensaje };
  }

  // Cancelar: primero el dinero. Cada paso hecho queda anotado; si Stripe falla, no se cierra nada y el aviso al equipo dice
  // qué sí se hizo. Una falla al guardar el estado del pago (Stripe ya respondió) no se reporta como falla del banco.
  const hechos: string[] = [];
  const pendientes: string[] = [];
  const marcar = async (id: string, from: string, to: string) => {
    try { await d.markPayment(id, from, to); } catch (e) { pendientes.push(`marcar ${id} como ${to} (${(e as Error).message})`); }
  };
  try {
    for (const p of plan.liberar) {
      await d.cancelHold(p.paymentIntent!, `release_${p.id}`);
      hechos.push(`retención ${p.id} liberada`);
      await marcar(p.id, "held", "released");
    }
    for (const r of plan.reembolsar) {
      await d.refund(r.pago.paymentIntent!, r.centavos, `refund_${r.pago.id}`);
      hechos.push(`reembolso de $${(r.centavos / 100).toFixed(2)} MXN del pago ${r.pago.id}`);
      await marcar(r.pago.id, "paid", "refunded");
    }
  } catch (e) {
    console.error(`[gestion] dinero ${s.ref}:`, (e as Error).message);
    const ya = hechos.length ? ` Ya se hizo: ${hechos.join("; ")}.` : " No se movió dinero.";
    await quiet("aviso falla", () => d.sendTeam(mail(`Mila no pudo cancelar ${s.ref}`, `Stripe respondió con error (${(e as Error).message}).${ya} Termina en el gestor; la solicitud sigue abierta.`)));
    return { ok: false, code: "stripe_error", motivo: "No se pudo completar con el banco; el equipo lo revisa y te confirmamos por aquí." };
  }
  for (const p of plan.expirar) {
    try { await d.expireSession(p.stripeSessionId); await marcar(p.id, "pending", "replaced"); }
    catch (e) { pendientes.push(`la liga de pago ${p.id} sigue abierta: expírala (${(e as Error).message})`); }
  }
  const total = plan.reembolsar.reduce((a, r) => a + r.centavos, 0);
  const detalle = [plan.liberar.length ? "retención liberada sin cargo" : "", total ? `reembolso del ${plan.reembolsoPct} % ($${(total / 100).toFixed(2)} MXN)` : "", plan.devolucion && plan.devolucion.pct > 0 ? `devolución pedida al proveedor (hasta ${plan.devolucion.pct} %)` : "", plan.devolucion?.segunProveedor ? "devolución pedida al proveedor (cálculo por escrito según servicios y hotel)" /* REQ-11331 */ : "", !plan.liberar.length && !total && !plan.devolucion?.pct && !plan.devolucion?.segunProveedor ? "sin movimiento de dinero" : ""].filter(Boolean).join("; ");
  const nota = sello(ahora, `Cancelada por el titular por WhatsApp según la política del proveedor: ${detalle}.`);
  try { await d.updateRequest(s.id, { status: "closed", notes: t.notes ? `${t.notes}\n${nota}` : nota }); }
  catch (e) { pendientes.push(`cerrar la solicitud en el gestor (${(e as Error).message})`); }
  // REQ-11213: con cobro, la devolución queda pedida al proveedor; el reembolso sale solo por lo que el proveedor devuelva.
  const dev = plan.devolucion;
  if (dev && d.registrarDevolucion) {
    try {
      await d.registrarDevolucion(s.id, dev.pct > 0 || dev.segunProveedor ? "devolucion_pedida" : "sin_devolucion", dev.segunProveedor
        ? "Cancelada por Mila; términos del proveedor: según servicios y hotel, cálculo por escrito pedido al proveedor." // REQ-11331
        : `Cancelada por Mila; términos del proveedor: hasta ${dev.pct} %.`);
    }
    catch (e) { pendientes.push(`marcar la devolución del proveedor en el gestor (${(e as Error).message})`); }
  }
  const avisoDev = dev?.segunProveedor // REQ-11331
    ? " Pídele al proveedor por escrito el cálculo de la devolución (depende de los servicios y del hotel). Cuando la regrese, anota el monto en /admin/solicitudes: el reembolso al cliente sale solo por ese monto."
    : dev && dev.pct > 0
    ? ` Se le pidió al proveedor la devolución según sus términos (hasta ${dev.pct} %). Cuando la regrese, anota el monto en /admin/solicitudes: el reembolso al cliente sale solo por ese monto.`
    : dev ? " Según los términos del proveedor, sin devolución." : "";
  // REQ-11348, REQ-11352: la solicitud al proveedor se invalida y el proveedor se entera por su canal autorizado.
  let lineaProveedor = "";
  if (d.proveedor) {
    try { lineaProveedor = ` ${await d.proveedor.cancelar(s, { pedirDevolucion: !!dev && (dev.pct > 0 || !!dev.segunProveedor) })}`; } // REQ-11331
    catch (e) { lineaProveedor = ` PENDIENTE: avisarle al proveedor e invalidar su solicitud (${(e as Error).message}).`; }
  } else if (plan.confirmada) lineaProveedor = " Ya estaba confirmada: se le avisó al proveedor por correo."; // LEGACY
  await quiet("correo cliente", () => d.sendCustomer({ to: t.email, ...correoTitular(plan, s, t) }));
  await quiet("aviso equipo", () => d.sendTeam(mail(`Mila canceló ${s.ref}`, `${s.tripTitle} (${s.date}): ${detalle}.${lineaProveedor}${avisoDev}${pendientes.length ? ` PENDIENTE: ${pendientes.join("; ")}.` : ""}`)));
  if (!d.proveedor && (plan.confirmada || dev)) { // LEGACY (REQ-11192): solo sin `proveedor`
    await quiet("correo proveedor", () => d.sendProvider(mail(`Cancelación · reserva ${s.ref}`, `Hola:\nEl cliente de la reserva ${s.ref} (${s.tripTitle}, ${s.date}) la cancela, conforme a su política de cancelación.\n${dev?.segunProveedor ? "Por favor confírmennos la cancelación y envíennos por escrito el cálculo de lo que devuelven (servicios y hotel) y cuándo." /* REQ-11331 */ : dev && dev.pct > 0 ? `Según sus términos corresponde una devolución de hasta el ${dev.pct} %: por favor confírmennos la cancelación, el monto que devuelven y cuándo.` : "Por favor confírmennos la cancelación."} Gracias.\nTravel Puzzle`)));
  }
  return { ok: true, hecho: "cancelar", mensaje: plan.mensaje };
}

// LEGACY (REQ-11192, reemplazado por REQ-11349): grababa la fecha nueva antes de que el proveedor confirmara lugar y le escribía
// al correo comercial. Solo corre sin `proveedor` (pruebas viejas); se conserva oculto, reversible.
async function cambioLegacy(plan: Extract<PlanGestion, { ok: true; tipo: "cambiar_fecha" }>, s: SolicitudGestion, t: Titular, ahora: Date, d: GestionDeps, antes: string, despues: string): Promise<ResultadoGestion> {
  const nota = sello(ahora, `Cambio de fecha pedido por el titular por WhatsApp: ${antes} → ${despues} (dentro del plazo sin costo de la política).`);
  await d.updateRequest(s.id, { date: plan.fecha, time: plan.hora, endDate: plan.endDate, notes: t.notes ? `${t.notes}\n${nota}` : nota });
  await quiet("correo cliente", () => d.sendCustomer({ to: t.email, ...mail(`Tu reserva ${s.ref} cambió de fecha`, `Hola ${t.firstName}:\n${plan.mensaje}\nViaje: ${s.tripTitle}. Folio: ${s.ref}.`) }));
  await quiet("aviso equipo", () => d.sendTeam(mail(`Mila cambió la fecha de ${s.ref}`, `${s.tripTitle}: ${antes} → ${despues}. ${plan.confirmada ? "La reserva ya estaba confirmada: se le pidió el cambio al proveedor por correo; confirma el lugar." : "Aún sin confirmar con el proveedor: confirma el lugar en la nueva fecha."}`)));
  if (plan.confirmada) {
    await quiet("correo proveedor", () => d.sendProvider(mail(`Cambio de fecha · reserva ${s.ref}`, `Hola:\nEl cliente de la reserva ${s.ref} (${s.tripTitle}) pide cambiar del ${antes} al ${despues}, dentro del plazo sin costo de su política.\n¿Nos confirman lugar en la nueva fecha? Gracias.\nTravel Puzzle`)));
  }
  return { ok: true, hecho: "cambiar_fecha", mensaje: plan.mensaje };
}

export type { PagoGestion };
