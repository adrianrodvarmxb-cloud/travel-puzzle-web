/**
 * REQ-11213 (PO, 11-12-2026 00:05 CDMX: «no se devuelve dinero de reembolso hasta que el proveedor lo devuelva, y solo lo que
 * devuelva»): el PO reembolsa al cliente, desde el gestor, lo que el proveedor ya devolvió. Dependencias por parámetro (DIP).
 * Cada reembolso lleva llave de idempotencia por pago y por monto previo, y lo reembolsado se suma con candado optimista.
 */
import { decidirReembolso, type Liquidacion, type PagoDinero } from "./lib/devolucion";

type Mail = { to: string; subject: string; text: string; html: string };
export interface ReembolsoDeps {
  refund(paymentIntent: string, centavos: number, idempotencyKey: string): Promise<unknown>;
  markPayment(id: string, from: string, to: string): Promise<boolean>;
  sumarReembolsado(antes: number, centavos: number): Promise<boolean>;
  sendCustomer(m: Mail): Promise<unknown>;
  sendTeam(m: Omit<Mail, "to">): Promise<unknown>;
}
export interface SolicitudReembolso { ref: string; tripTitle: string; email: string; firstName: string }
export type ResultadoReembolso = { ok: true; centavos: number } | { ok: false; code: string; motivo: string };

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const mail = (subject: string, text: string) => ({ subject, text, html: text.split("\n").map((l) => `<p>${esc(l)}</p>`).join("") });
const mxn = (c: number) => `$${(c / 100).toFixed(2)} MXN`;

// REQ-11213
export async function ejecutarReembolso(s: SolicitudReembolso, pagos: PagoDinero[], liq: Liquidacion | null, d: ReembolsoDeps): Promise<ResultadoReembolso> {
  const plan = decidirReembolso(pagos, liq);
  if (!plan.ok) return plan;
  const antes = liq!.reembolsadoCentavos;
  let hecho = 0;
  const pendientes: string[] = [];
  try {
    for (const p of plan.partes) {
      await d.refund(p.pago.paymentIntent!, p.centavos, `refund_${p.pago.id}_${antes}`);
      hecho += p.centavos;
      if (p.completo) {
        try { await d.markPayment(p.pago.id, "paid", "refunded"); } catch (e) { pendientes.push(`marcar ${p.pago.id} como reembolsado (${(e as Error).message})`); }
      }
    }
  } catch (e) {
    console.error(`[reembolso] ${s.ref}:`, (e as Error).message);
    if (hecho) { try { await d.sumarReembolsado(antes, hecho); } catch { pendientes.push(`anotar ${mxn(hecho)} reembolsados`); } }
    await d.sendTeam(mail(`Reembolso incompleto ${s.ref}`, `Stripe respondió con error (${(e as Error).message}). ${hecho ? `Ya se reembolsó ${mxn(hecho)}.` : "No se movió dinero."}${pendientes.length ? ` PENDIENTE: ${pendientes.join("; ")}.` : ""}`)).catch(() => {});
    return { ok: false, code: "stripe_error", motivo: "Stripe respondió con error; revisa el aviso del equipo." };
  }
  try { if (!(await d.sumarReembolsado(antes, hecho))) pendientes.push(`anotar ${mxn(hecho)} reembolsados (cambió mientras tanto)`); }
  catch (e) { pendientes.push(`anotar ${mxn(hecho)} reembolsados (${(e as Error).message})`); }
  await d.sendCustomer({ to: s.email, ...mail(`Reembolso de tu reserva ${s.ref}`, `Hola ${s.firstName}:\nEl operador ya nos regresó la devolución de tu reserva cancelada (${s.tripTitle}). Te reembolsamos ${mxn(hecho)} al mismo medio de pago; tu banco puede tardar de 5 a 10 días hábiles en reflejarlo.\nFolio: ${s.ref}.`) }).catch(() => {});
  await d.sendTeam(mail(`Reembolso hecho ${s.ref}`, `${s.tripTitle}: se reembolsó ${mxn(hecho)}, lo que devolvió el proveedor.${pendientes.length ? ` PENDIENTE: ${pendientes.join("; ")}.` : ""}`)).catch(() => {});
  return { ok: true, centavos: hecho };
}
