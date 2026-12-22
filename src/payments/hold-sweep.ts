/** Barrido de retenciones: avisa al día 5 y libera las vencidas (REQ-3484). Dependencias por parámetro (I/O fuera). */
import type { AlternativasCorreo } from "@/acompanamiento/lib/alternativas";
import { classifyHold } from "./lib/hold-notices";
import type { PaymentKind } from "./lib/checkout";
import { buildHoldNoticeTeamEmail, buildReleasedCustomerEmail, buildReleasedTeamEmail } from "./lib/email";
import { buildAvisoConfirmadaPO, diaAvisoConfirmada, type ReservaViva } from "./lib/hold-confirmada";

type Mail = { to: string; subject: string; html: string; text: string };

export interface HeldRow {
  payment: { id: string; paymentIntent: string | null; amountCentavos: number; kind: PaymentKind };
  request: { id: string; ref: string; tripTitle: string; email: string; firstName: string; language?: string };
  /** Cuándo quedó retenida (el pago pasa a «held» una sola vez). */
  heldAt: Date;
}

export interface SweepDeps {
  enabled: boolean; now: Date; siteUrl: string; logoUrl: string;
  /** REQ-11178 REQ-11389: WhatsApp del sitio (WHATSAPP_NUMBER) para el botón de Mila en los correos al cliente. */
  whatsapp?: string;
  listHeld(): Promise<HeldRow[]>;
  /** Marca de «aviso del día 5 ya enviado» por pago. */
  wasNoticed(paymentId: string): Promise<boolean>;
  markNoticed(paymentId: string): Promise<void>;
  cancel(paymentIntent: string, idempotencyKey: string): Promise<unknown>;
  /** REQ-11765: estado real en Stripe; se consulta solo si liberar falla. */
  estadoRetencion(paymentIntent: string): Promise<string>;
  markReleased(paymentId: string): Promise<boolean>;
  setRequestStatus(id: string, status: string): Promise<unknown>;
  sendCustomer(m: Mail): Promise<unknown>;
  sendTeam(m: Omit<Mail, "to">): Promise<unknown>;
  /** REQ-11360: alternativas para el correo de «liberamos tu tarjeta»; opcional. */
  alternativas?(ref: string): Promise<AlternativasCorreo | null>;
  /**
   * REQ-11344: la reserva ya está viva con el proveedor (OctoBooking de Tangol/Big Bus o ReservaSolicitud 'confirmada').
   * Si devuelve algo, el barrido no libera ni cobra: avisa al PO. Si lanza, no se libera (se reintenta la hora siguiente).
   */
  confirmadaConProveedor?(h: HeldRow): Promise<ReservaViva | null>;
  /** REQ-11344: aviso urgente al PO (mismo canal de REQ-11252: WhatsApp y correo). Sin él, va al equipo. */
  avisarPO?(asunto: string, texto: string): Promise<unknown>;
}

export type SweepResult = { skipped: "disabled" } | { noticed: number; expired: number; failed: number; protegidas: number };

// REQ-3484, REQ-11344
export async function runHoldSweep(d: SweepDeps): Promise<SweepResult> {
  if (!d.enabled) return { skipped: "disabled" };
  const adminUrl = `${d.siteUrl}/admin/solicitudes`;
  let noticed = 0, expired = 0, failed = 0, protegidas = 0;
  for (const h of await d.listHeld()) {
    const { payment: p, request: r } = h;
    const info = { ref: r.ref, tripTitle: r.tripTitle, firstName: r.firstName, kind: p.kind, centavos: p.amountCentavos, logoUrl: d.logoUrl, whatsapp: d.whatsapp /* REQ-11178 */, idioma: r.language /* REQ-11862 */ };
    try {
      // REQ-11344: con la reserva viva con el proveedor, ni se libera ni se cobra: aviso urgente al PO (días 5, 6 y al vencer).
      const viva = d.confirmadaConProveedor ? await d.confirmadaConProveedor(h) : null;
      if (viva) {
        const dia = diaAvisoConfirmada(h.heldAt, d.now);
        if (dia === null) continue;
        const marca = `${p.id}:po_d${dia}`;
        if (await d.wasNoticed(marca)) continue;
        const { asunto, texto } = buildAvisoConfirmadaPO({ ref: r.ref, tripTitle: r.tripTitle, centavos: p.amountCentavos, heldAt: h.heldAt, adminUrl, dia, viva });
        if (d.avisarPO) await d.avisarPO(asunto, texto);
        else await d.sendTeam({ subject: asunto, text: texto, html: `<pre style="font-family:inherit;white-space:pre-wrap">${texto.replace(/[&<>]/g, (x) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[x]!))}</pre>` });
        await d.markNoticed(marca);
        protegidas++;
        continue;
      }
      const c = classifyHold(h.heldAt, d.now);
      if (c.stage === "notice") {
        if (await d.wasNoticed(p.id)) continue;
        await d.sendTeam(buildHoldNoticeTeamEmail(info, adminUrl, c.daysLeft));
        await d.markNoticed(p.id);
        noticed++;
      } else if (c.stage === "expired") {
        // REQ-11765: Stripe suele haberla soltado ya. Si liberar falla, solo se cierra y se le dice «sin cargo» al cliente
        // cuando Stripe dice que quedó cancelada; si se cobró, lo ve una persona, y ante la duda se reintenta en una hora.
        if (p.paymentIntent && !(await liberadaEnStripe(d, h))) { failed++; continue; }
        if (!(await d.markReleased(p.id))) continue;
        await d.setRequestStatus(r.id, "closed");
        await d.sendCustomer({ to: r.email, ...buildReleasedCustomerEmail(info, await d.alternativas?.(r.ref).catch(() => null)) }) /* REQ-11360 */.catch((e) => console.error(`[retenciones] correo ${r.ref}:`, (e as Error).message));
        await d.sendTeam(buildReleasedTeamEmail(info, adminUrl, "venció la retención de 7 días sin confirmar con el proveedor")).catch((e) => console.error(`[retenciones] aviso ${r.ref}:`, (e as Error).message));
        expired++;
      }
    } catch (e) {
      failed++;
      console.error(`[retenciones] ${r.ref}:`, (e as Error).message);
    }
  }
  return { noticed, expired, failed, protegidas };
}

// REQ-11765
async function liberadaEnStripe(d: SweepDeps, { payment: p, request: r }: HeldRow): Promise<boolean> {
  try { await d.cancel(p.paymentIntent!, `release_${p.id}`); return true; }
  catch (e) { console.warn(`[retenciones] ${r.ref}: Stripe no la liberó (${(e as Error).message})`); }
  const estado = await d.estadoRetencion(p.paymentIntent!);
  if (estado === "canceled") return true;
  const marca = `${p.id}:cobrada`;
  if (estado === "succeeded" && !(await d.wasNoticed(marca))) {
    const asunto = `Revisa ${r.ref}: Stripe la cobró y el sitio la tenía como retenida`;
    const texto = `La retención de ${r.ref} (${r.tripTitle}) venció en el sitio, pero en Stripe aparece cobrada (${p.paymentIntent}). No se liberó ni se le escribió al cliente. Anótala como pagada o reembólsala desde ${d.siteUrl}/admin/solicitudes.`;
    await (d.avisarPO ? d.avisarPO(asunto, texto) : d.sendTeam({ subject: asunto, text: texto, html: `<p>${texto.replace(/[&<>]/g, (x) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[x]!))}</p>` }));
    await d.markNoticed(marca);
  }
  return false;
}
