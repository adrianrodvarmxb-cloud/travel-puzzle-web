/**
 * REQ-11192 / REQ-11193 / REQ-11207: carga una solicitud, decide con la política del proveedor y (si no es solo vista previa)
 * ejecuta. Lo usan la ruta del agente (/api/agente/gestion, titular verificado) y el gestor (/api/admin/solicitudes/[id]/reembolso,
 * donde el PO aprueba un reembolso con su sesión de ADMIN). Si la base falla, lanza: el que llama responde 503.
 */
import { MILA_CORREO, MILA_REMITENTE } from '@/notifications/lib/remitente-mila'; // REQ-11284
import { conWhatsAppPO } from '@/notifications/whatsapp-po';
import { enviarComoMila, baseDeD1 } from '@/notifications/mila-envio'; // INC-039
import { apiSuelta, decidirGestion, type AccionGestion, type PagoGestion, type PlanGestion, type ReservaApi } from './lib/gestion';
import { ejecutarGestion, type GestionDeps, type ResultadoGestion } from './gestion';
import { dineroEncendido, verificarTitular, type SolicitudCliente, type Verificacion } from './lib/cliente';
import { registrarDevolucion, type D1Devolucion } from './devolucion-store';
import { zonasDeViajes, type D1Zonas } from './zonas'; // REQ-12341
import { politicaDeFicha, politicaDeTour, politicaVigente } from './lib/estado-proveedor';
import { diagnosticoConfigReserva } from '@/reservas-proveedor/lib/config';
import { cancelarTangolPorMila, type SalidaCancelTangol } from './cancelar-tangol';
import { cancelarConProveedor, cambiarFechaConProveedor, type ResultadoProveedor } from '@/reservas-proveedor/gestion-cliente';

export interface PedidoGestion {
  accion: AccionGestion;
  nuevaFecha?: string; nuevaHora?: string;
  retencionOfrecida?: boolean; aceptaSinReembolso?: boolean;
  poAprobado?: boolean; poNota?: string;
}
export type Titularidad = { telefono?: string; folio?: string; correo?: string } | 'admin';
export type SalidaGestion =
  | { tipo: 'sin_solicitud' }
  | { tipo: 'no_verificado'; v: Extract<Verificacion, { ok: false }> }
  | { tipo: 'plan'; plan: Extract<PlanGestion, { ok: false }> | Extract<PlanGestion, { ok: true }> }
  | { tipo: 'hecho'; res: ResultadoGestion }
  | SalidaCancelTangol; // REQ-11398

type D1 = { prepare(q: string): { bind(...v: unknown[]): { first<T>(): Promise<T | null> } } };

/** REQ-11352: con false, Mila ya no le escribe al correo comercial de la agencia (cambiar a true lo regresa). */
const LEGACY_CORREO_COMERCIAL = false;

/** REQ-11348, REQ-11349: una línea para el aviso al equipo con lo que pasó del lado del proveedor. */
// REQ-11348
export function lineaProveedor(r: ResultadoProveedor): string {
  const sol = [r.solicitudes.invalidadas ? `${r.solicitudes.invalidadas} solicitud(es) al proveedor invalidada(s) (el enlace ya no confirma)` : "",
    r.solicitudes.confirmadas ? "la reserva confirmada queda marcada como cancelada por el viajero" : ""].filter(Boolean).join("; ");
  const prov = { avisado: "Se le avisó al proveedor por su canal autorizado, en el hilo [TP-…].", pedido: "Se le pidió al proveedor la fecha nueva con enlaces de confirmación.",
    sin_canal: `NO se le escribió al proveedor (${r.motivo ?? "sin canal autorizado"}): te llegó el aviso para hacerlo tú.`, no_hace_falta: "El proveedor no tenía la solicitud: no hizo falta avisarle.",
    error: `PENDIENTE: no salió el aviso al proveedor (${r.motivo ?? "error"}).` }[r.proveedor];
  return [sol && `${sol[0].toUpperCase()}${sol.slice(1)}.`, prov].filter(Boolean).join(" ");
}

// REQ-11207
export async function gestionarSolicitud(donde: { ref: string } | { id: string }, pedido: PedidoGestion, quien: Titularidad, opciones: { soloPlan?: boolean } = {}): Promise<SalidaGestion> {
  const env = process.env as Record<string, string | undefined>;
  const [{ getPrisma, getD1 }, { createStripeClient }, { sendEmail }] = await Promise.all([
    import('@/lib/prisma'), import('@/payments/stripe-client'), import('@/notifications/resend'),
  ]);
  const prisma = getPrisma();
  const r = 'ref' in donde
    ? await prisma.tripRequest.findUnique({ where: { ref: donde.ref.trim().toUpperCase() } })
    : await prisma.tripRequest.findUnique({ where: { id: donde.id } });
  if (!r) return { tipo: 'sin_solicitud' };
  if (quien !== 'admin') {
    const v = verificarTitular(quien, [r as unknown as SolicitudCliente]);
    if (!v.ok) return { tipo: 'no_verificado', v };
  }
  // Sin la política ni sin saber si hay reserva por API no se decide: si la base falla, se lanza.
  const trip = await prisma.trip.findUnique({ where: { id: r.tripId }, select: { cancellation: true, agencyId: true, agency: { select: { email: true } } } });
  const ficha = trip ? politicaDeFicha(trip.cancellation, { tripId: r.tripId, agencyId: trip.agencyId }) : null; // REQ-11835
  const pagos = (await prisma.payment.findMany({ where: { requestId: r.id }, select: { id: true, status: true, amountCentavos: true, paymentIntent: true, stripeSessionId: true } })) as PagoGestion[];
  const d1 = (() => { try { return getD1(); } catch { return null; } })() as unknown as D1 | null;
  if (!d1) throw new Error('sin D1 para revisar reservas por API');
  const reservaApi = await d1.prepare('SELECT provider, status FROM "OctoBooking" WHERE "requestId" = ? ORDER BY "createdAt" DESC LIMIT 1').bind(r.id).first<ReservaApi>();
  // REQ-12255: confirmada por un proveedor sin API (migración 0041; sin la tabla no hay ninguna).
  const confirmadaConProveedor = !!(await d1.prepare('SELECT 1 AS "x" FROM "ReservaSolicitud" WHERE "ref" = ? AND "estado" = \'confirmada\' LIMIT 1').bind(r.ref).first()
    .catch((e) => { if (/no such table/i.test((e as Error).message)) return null; throw e; }));
  // REQ-11398 (parte 2): la reserva de Tangol la cancela Mila por el titular, tras la retención y dentro del plazo sin cargo,
  // con `cancelTangolBooking` (misma regla que Mi cuenta). Apagada (TANGOL_RESERVA_AUTO_ENABLED) o sin reserva guardada: sigue igual.
  if (pedido.accion === 'cancelar' && quien !== 'admin' && r.status !== 'closed' && reservaApi?.provider === 'tangol' && !apiSuelta(reservaApi)) {
    const { tangolCancelDepsFromEnv } = await import('@/tangol/cancel-deps');
    const t = await cancelarTangolPorMila(r.ref, { retencionOfrecida: !!pedido.retencionOfrecida, soloPlan: !!opciones.soloPlan }, await tangolCancelDepsFromEnv(env));
    if (t) return t;
  }
  // REQ-11350: sin Trip (Tangol: tripId apunta a Tour), la política del tour con la misma regla que su ficha.
  const tour = !trip && r.tripId ? politicaDeTour(await d1.prepare('SELECT "availabilityRules", "cancellationPolicy", "providerId", "externalId" FROM "Tour" WHERE "id" = ? LIMIT 1').bind(r.tripId).first<Record<string, unknown>>().catch(() => null)) : null;
  // REQ-11351: los términos del convenio del proveedor (ProveedorConfig.terminos) mandan sobre la ficha cuando existen.
  const filaProveedor = trip?.agencyId ? await d1.prepare('SELECT * FROM "Proveedor" WHERE "agencyId" = ? LIMIT 1').bind(trip.agencyId).first<Record<string, unknown>>().catch(() => null) : null;
  const vigente = politicaVigente({ convenio: diagnosticoConfigReserva(filaProveedor).terminos, ficha, tour: tour?.politica ?? null });

  const zona = r.tripId ? (await zonasDeViajes(d1 as unknown as D1Zonas, [r.tripId])).get(r.tripId) : null; // REQ-12341
  const solicitud = { id: r.id, ref: r.ref, status: r.status, date: r.date, endDate: r.endDate, time: r.time, tripTitle: r.tripTitle, zona };
  const ahora = new Date();
  const plan = decidirGestion({
    accion: pedido.accion, solicitud, pagos, politica: vigente.politica, confirmadaConProveedor, politicaFuente: vigente.fuente ?? undefined, terminosConvenio: vigente.terminosConvenio, reservaApi, ahora, // REQ-11350, REQ-11351
    nuevaFecha: pedido.nuevaFecha, nuevaHora: pedido.nuevaHora, retencionOfrecida: pedido.retencionOfrecida, aceptaSinReembolso: pedido.aceptaSinReembolso,
    dinero: dineroEncendido(env), poAprobado: pedido.poAprobado,
  });
  if (!plan.ok || opciones.soloPlan) return { tipo: 'plan', plan };
  if (pedido.poAprobado && plan.tipo === 'cancelar' && plan.reembolsar.length) console.info(`[gestion] reembolso con OK del PO ${r.ref}: ${JSON.stringify(pedido.poNota ?? '')}`);

  const stripe = createStripeClient({ secretKey: env.STRIPE_SECRET_KEY ?? '', fetch, apiBase: env.STRIPE_API_BASE /* REQ-11532 */ });
  // REQ-11284: lo que Mila ejecuta (cambio de fecha, cancelación) le escribe al cliente y al proveedor desde su buzón.
  // INC-039 (REQ-11470…11472): firma de Mila, presentación la primera vez y copia a Adri y Claudia (enviarComoMila).
  const send = (m: { to: string; subject: string; html: string; text: string }) =>
    enviarComoMila({ ...m, to: [m.to] }, { db: baseDeD1(d1 as never), ahora: new Date().toISOString(),
      enviar: (c) => sendEmail({ apiKey: env.RESEND_API_KEY ?? '', fetch }, { ...c, to: c.to[0], html: c.html ?? '', from: MILA_REMITENTE, replyTo: MILA_CORREO }) });
  const proveedor = trip?.agency?.email?.trim() ?? '';
  const deps: GestionDeps = {
    updateRequest: (id, data) => prisma.tripRequest.update({ where: { id }, data }),
    cancelHold: (pi, key) => stripe.cancelPaymentIntent(pi, key),
    refund: (pi, c, key) => stripe.refundAmount(pi, c, key),
    expireSession: (id) => stripe.expireCheckoutSession(id),
    markPayment: async (id, from, to) => (await prisma.payment.updateMany({ where: { id, status: from }, data: { status: to } })).count > 0,
    sendCustomer: send,
    sendTeam: conWhatsAppPO((m: { subject: string; html: string; text: string }) => send({ ...m, to: env.EMAIL_REPLY_TO ?? 'info@travelpuzzle.com.mx' }), env), // REQ-11342
    // LEGACY (REQ-11352): el correo comercial (Agency.email) no es canal autorizado para reservas. Oculto, reversible.
    sendProvider: async (m) => { if (LEGACY_CORREO_COMERCIAL && proveedor) await send({ ...m, to: proveedor }); },
    // REQ-11348, REQ-11349, REQ-11352: la solicitud al proveedor y su canal autorizado (config de reservas / hilo [TP-…]).
    proveedor: {
      cancelar: async (s, p) => lineaProveedor(await cancelarConProveedor(s.ref, { viaje: s.tripTitle, fecha: s.date, hora: s.time || null, status: r.status, pedirDevolucion: p.pedirDevolucion }, (await import('@/reservas-proveedor/deps')).gestionProveedorDeps(env))),
      cambiarFecha: async (s, nueva) => lineaProveedor(await cambiarFechaConProveedor(s.ref, { viaje: s.tripTitle, fecha: s.date, hora: s.time || null, status: r.status, nueva }, (await import('@/reservas-proveedor/deps')).gestionProveedorDeps(env))),
    },
    // REQ-11213: con cobro, la devolución queda pedida al proveedor en "ProviderSettlement".
    registrarDevolucion: (id, estado, nota) => registrarDevolucion(d1 as unknown as D1Devolucion, id, estado, nota, new Date()),
  };
  return { tipo: 'hecho', res: await ejecutarGestion(plan, solicitud, { email: r.email, firstName: r.firstName, notes: r.notes }, ahora, deps) };
}
