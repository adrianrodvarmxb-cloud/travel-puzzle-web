/**
 * REQ-11212 / REQ-11213: arma lo que el gestor necesita para el dinero del lado del proveedor (solicitud, pagos, liquidación)
 * y ejecuta las acciones del PO. Lo usan /api/admin/solicitudes/[id]/proveedor y /api/admin/solicitudes/[id]/reembolso.
 * Si la base falla, lanza: el que llama responde 503.
 */
import { aplicarAccionProveedor, decidirReembolso, enPlazoSugerido, etapaDinero, type AccionProveedor, type Liquidacion, type OpcionesReembolso, type PagoDinero } from './lib/devolucion';
import { conWhatsAppPO } from '@/notifications/whatsapp-po';
import { leerLiquidacion, guardarLiquidacion, sumarReembolsado, type D1Devolucion } from './devolucion-store';
import { ejecutarReembolso, type ResultadoReembolso } from './reembolso';

async function cargar(id: string) {
  const { getPrisma, getD1 } = await import('@/lib/prisma');
  const prisma = getPrisma();
  const r = await prisma.tripRequest.findUnique({ where: { id }, select: { id: true, ref: true, tripTitle: true, email: true, firstName: true } });
  if (!r) return null;
  const pagos = (await prisma.payment.findMany({ where: { requestId: id }, select: { id: true, status: true, amountCentavos: true, paymentIntent: true } })) as PagoDinero[];
  const d1 = getD1() as unknown as D1Devolucion;
  const liq = await leerLiquidacion(d1, id);
  // REQ-11404: la última reserva por API (si hay) solo para sugerir la casilla «en plazo»; si la tabla falla, no se sugiere.
  const reservaApi = await (d1 as unknown as { prepare(q: string): { bind(...v: unknown[]): { first<T>(): Promise<T | null> } } })
    .prepare('SELECT "provider", "status" FROM "OctoBooking" WHERE "requestId" = ? ORDER BY "createdAt" DESC LIMIT 1').bind(id)
    .first<{ provider: string; status: string }>().catch(() => null);
  return { prisma, d1, r, pagos, liq, reservaApi };
}

const cobrado = (pagos: PagoDinero[]) => pagos.filter((p) => p.status === 'paid' || p.status === 'refunded').reduce((a, p) => a + p.amountCentavos, 0);
const vista = (pagos: PagoDinero[], liq: Liquidacion | null) => ({ etapa: etapaDinero(pagos, liq), liquidacion: liq, cobradoCentavos: cobrado(pagos), reembolso: decidirReembolso(pagos, liq) });

// REQ-11212; REQ-11404: también el reembolso total en plazo y la sugerencia de la casilla.
export async function verDinero(id: string) {
  const c = await cargar(id);
  return c ? { ...vista(c.pagos, c.liq), reembolsoTotal: decidirReembolso(c.pagos, c.liq, { totalEnPlazo: true }), enPlazoSugerido: enPlazoSugerido(c.reservaApi) } : null;
}

// REQ-11212
export async function marcarProveedor(id: string, accion: AccionProveedor) {
  const c = await cargar(id);
  if (!c) return null;
  const ahora = new Date();
  const out = aplicarAccionProveedor(c.liq, accion, cobrado(c.pagos), ahora);
  if (!out.ok) return out;
  await guardarLiquidacion(c.d1, id, out.liq, ahora);
  return { ok: true as const, ...vista(c.pagos, out.liq) };
}

// REQ-11213; REQ-11404: `totalEnPlazo` = la casilla del PO (cancelación en plazo sin cargo → reembolso total).
export async function reembolsarDevuelto(id: string, o: OpcionesReembolso = {}): Promise<ResultadoReembolso | null> {
  const c = await cargar(id);
  if (!c) return null;
  const env = process.env as Record<string, string | undefined>;
  const [{ createStripeClient }, { sendEmail }] = await Promise.all([import('@/payments/stripe-client'), import('@/notifications/resend')]);
  const stripe = createStripeClient({ secretKey: env.STRIPE_SECRET_KEY ?? '', fetch, apiBase: env.STRIPE_API_BASE /* REQ-11532 */ });
  const send = (m: { to: string; subject: string; html: string; text: string }) =>
    sendEmail({ apiKey: env.RESEND_API_KEY ?? '', fetch }, { ...m, from: env.EMAIL_FROM ?? '', replyTo: env.EMAIL_REPLY_TO });
  return ejecutarReembolso(c.r, c.pagos, c.liq, {
    refund: (pi, cents, key) => stripe.refundAmount(pi, cents, key),
    markPayment: async (pid, from, to) => (await c.prisma.payment.updateMany({ where: { id: pid, status: from }, data: { status: to } })).count > 0,
    sumarReembolsado: (antes, cents) => sumarReembolsado(c.d1, id, antes, cents, new Date()),
    sendCustomer: send,
    sendTeam: conWhatsAppPO((m: { subject: string; html: string; text: string }) => send({ ...m, to: env.EMAIL_REPLY_TO ?? 'info@travelpuzzle.com.mx' }), env), // REQ-11342
  }, o);
}
