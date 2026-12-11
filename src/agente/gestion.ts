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
}

export interface Titular { email: string; firstName: string; notes: string }
export type ResultadoGestion = { ok: true; hecho: "cambiar_fecha" | "cancelar"; mensaje: string } | { ok: false; code: "stripe_error"; motivo: string };

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const mail = (subject: string, text: string) => ({ subject, text, html: text.split("\n").map((l) => `<p>${esc(l)}</p>`).join("") });
const quiet = async (label: string, p: () => Promise<unknown>) => { try { await p(); } catch (e) { console.error(`[gestion] ${label}:`, (e as Error).message); } };
const sello = (ahora: Date, t: string) => `[${ahora.toISOString().slice(0, 16)}Z Mila] ${t}`;

// REQ-11192
export async function ejecutarGestion(plan: Extract<PlanGestion, { ok: true }>, s: SolicitudGestion, t: Titular, ahora: Date, d: GestionDeps): Promise<ResultadoGestion> {
  if (plan.tipo === "cambiar_fecha") {
    const antes = `${s.date}${s.time ? ` ${s.time}` : ""}`, despues = `${plan.fecha}${plan.hora ? ` ${plan.hora}` : ""}`;
    const nota = sello(ahora, `Cambio de fecha pedido por el titular por WhatsApp: ${antes} → ${despues} (dentro del plazo sin costo de la política).`);
    await d.updateRequest(s.id, { date: plan.fecha, time: plan.hora, endDate: plan.endDate, notes: t.notes ? `${t.notes}\n${nota}` : nota });
    await quiet("correo cliente", () => d.sendCustomer({ to: t.email, ...mail(`Tu reserva ${s.ref} cambió de fecha`, `Hola ${t.firstName}:\n${plan.mensaje}\nViaje: ${s.tripTitle}. Folio: ${s.ref}.`) }));
    await quiet("aviso equipo", () => d.sendTeam(mail(`Mila cambió la fecha de ${s.ref}`, `${s.tripTitle}: ${antes} → ${despues}. ${plan.confirmada ? "La reserva ya estaba confirmada: se le pidió el cambio al proveedor por correo; confirma el lugar." : "Aún sin confirmar con el proveedor: confirma el lugar en la nueva fecha."}`)));
    if (plan.confirmada) {
      await quiet("correo proveedor", () => d.sendProvider(mail(`Cambio de fecha · reserva ${s.ref}`, `Hola:\nEl cliente de la reserva ${s.ref} (${s.tripTitle}) pide cambiar del ${antes} al ${despues}, dentro del plazo sin costo de su política.\n¿Nos confirman lugar en la nueva fecha? Gracias.\nTravel Puzzle`)));
    }
    return { ok: true, hecho: "cambiar_fecha", mensaje: plan.mensaje };
  }

  // Cancelar: primero el dinero (si Stripe falla, no se cierra nada y el equipo revisa).
  try {
    for (const p of plan.liberar) {
      await d.cancelHold(p.paymentIntent!, `release_${p.id}`);
      await d.markPayment(p.id, "held", "released");
    }
    for (const r of plan.reembolsar) {
      await d.refund(r.pago.paymentIntent!, r.centavos, `refund_${r.pago.id}`);
      await d.markPayment(r.pago.id, "paid", "refunded");
    }
  } catch (e) {
    console.error(`[gestion] dinero ${s.ref}:`, (e as Error).message);
    await quiet("aviso falla", () => d.sendTeam(mail(`Mila no pudo cancelar ${s.ref}`, `Stripe respondió con error al liberar o reembolsar (${(e as Error).message}). Revisa en el gestor; la solicitud sigue abierta.`)));
    return { ok: false, code: "stripe_error", motivo: "No se pudo completar con el banco; el equipo lo revisa y te confirmamos por aquí." };
  }
  for (const p of plan.expirar) await quiet(`expirar ${p.id}`, async () => { await d.expireSession(p.stripeSessionId); await d.markPayment(p.id, "pending", "replaced"); });
  const total = plan.reembolsar.reduce((a, r) => a + r.centavos, 0);
  const detalle = [plan.liberar.length ? "retención liberada sin cargo" : "", total ? `reembolso del ${plan.reembolsoPct} % ($${(total / 100).toFixed(2)} MXN)` : "", !plan.liberar.length && !total ? "sin movimiento de dinero" : ""].filter(Boolean).join("; ");
  const nota = sello(ahora, `Cancelada por el titular por WhatsApp según la política del proveedor: ${detalle}.`);
  await d.updateRequest(s.id, { status: "closed", notes: t.notes ? `${t.notes}\n${nota}` : nota });
  await quiet("correo cliente", () => d.sendCustomer({ to: t.email, ...mail(`Tu reserva ${s.ref} quedó cancelada`, `Hola ${t.firstName}:\n${plan.mensaje}\nViaje: ${s.tripTitle}. Folio: ${s.ref}.`) }));
  await quiet("aviso equipo", () => d.sendTeam(mail(`Mila canceló ${s.ref}`, `${s.tripTitle} (${s.date}): ${detalle}.${plan.confirmada ? " Ya estaba confirmada: se le avisó al proveedor por correo." : ""}`)));
  if (plan.confirmada) {
    await quiet("correo proveedor", () => d.sendProvider(mail(`Cancelación · reserva ${s.ref}`, `Hola:\nEl cliente de la reserva ${s.ref} (${s.tripTitle}, ${s.date}) la cancela, conforme a su política de cancelación.\nPor favor confírmennos la cancelación. Gracias.\nTravel Puzzle`)));
  }
  return { ok: true, hecho: "cancelar", mensaje: plan.mensaje };
}

export type { PagoGestion };
