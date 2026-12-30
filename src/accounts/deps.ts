/** Dependencias reales de las cuentas de cliente (D1 y Resend). REQ-1591…1594 y REQ-1599. */
import { dentroDelTope } from "@/ops/lib/tope";
import { cacheKvText } from "@/cache/kv-binding";
import { AGENCY_NAME } from '@/octo/deps';
import { getD1, getPrisma } from "@/lib/prisma";
import { ACCOUNTS_ENABLED } from "@/lib/features";
import { getTourSummary } from "@/booking/tour-summary";
import type { LoginDeps } from "./login";
import type { ProviderBookingRow, TourBookingRow, TripRequestRow } from "./lib/bookings";
import type { AccountVoucherDeps } from "./voucher";
import type { SelfCancelDeps } from "./self-cancel";

const userSelect = { id: true, email: true, name: true, role: true, updatedAt: true } as const;

export async function loginDeps(): Promise<LoginDeps> {
  const { sendEmail } = await import("@/notifications/resend");
  const prisma = getPrisma();
  return {
    now: new Date(),
    secret: process.env.AUTH_SECRET ?? "",
    siteUrl: process.env.SITE_URL ?? "",
    accountsEnabled: ACCOUNTS_ENABLED,
    // REQ-12262: 5 enlaces por correo cada hora y 300 al día en total.
    permitir: async (email) => (await dentroDelTope(cacheKvText(), `enlace:${email}`, 5, 3600)) && dentroDelTope(cacheKvText(), "enlace:total", 300),
    findUser: (email) => prisma.user.findUnique({ where: { email }, select: userSelect }),
    createUser: (email) => prisma.user.create({ data: { email, name: null, password: null, role: "CLIENT" }, select: userSelect }),
    touchUser: async (id) => { await prisma.user.update({ where: { id }, data: { updatedAt: new Date() } }); },
    send: (email) => sendEmail({ apiKey: process.env.RESEND_API_KEY ?? "", fetch }, { ...email, from: process.env.EMAIL_FROM ?? "", replyTo: process.env.EMAIL_REPLY_TO }),
  };
}

/** REQ-1593: reservas y solicitudes del correo de la sesión (sin distinguir mayúsculas). */
export async function loadAccountRows(email: string): Promise<{ tours: TourBookingRow[]; requests: TripRequestRow[] }> {
  const prisma = getPrisma();
  const e = email.trim().toLowerCase();
  if (!e) return { tours: [], requests: [] };
  // REQ-1593: la consulta cruda solo busca IDs sin distinguir mayúsculas; los campos se leen con Prisma (tipos correctos).
  const ids = await prisma.$queryRaw<Array<{ refNumber: string }>>`SELECT refNumber FROM FreetourBooking WHERE lower(email) = ${e} ORDER BY createdAt DESC LIMIT 200`;
  const raw = ids.length
    ? await prisma.freetourBooking.findMany({ where: { refNumber: { in: ids.map((r) => r.refNumber) } }, select: { refNumber: true, manageToken: true, tourExternalId: true, eventDate: true, status: true, paymentStatus: true, price: true, currency: true } })
    : [];
  const titles = new Map<number, string>();
  for (const r of raw) {
    if (r.tourExternalId && !titles.has(r.tourExternalId)) {
      const t = (await getTourSummary(prisma, r.tourExternalId, "es").catch(() => null))?.title;
      titles.set(r.tourExternalId, t ?? "Experiencia Travel Puzzle");
    }
  }
  const tours: TourBookingRow[] = raw.map((r) => ({
    refNumber: r.refNumber, manageToken: r.manageToken, title: r.tourExternalId ? titles.get(r.tourExternalId)! : "Experiencia Travel Puzzle",
    eventDate: r.eventDate, status: r.status, paymentStatus: r.paymentStatus, price: Number(r.price), currency: r.currency,
  }));
  const reqIds = await prisma.$queryRaw<Array<{ id: string }>>`SELECT id FROM TripRequest WHERE lower(email) = ${e} ORDER BY createdAt DESC LIMIT 200`;
  const reqRows = reqIds.length
    ? await prisma.tripRequest.findMany({ where: { id: { in: reqIds.map((r) => r.id) } }, select: { id: true, ref: true, tripTitle: true, date: true, status: true, createdAt: true, time: true, hotel: true } })
    : [];
  // REQ-11365: la reserva con el proveedor (Tangol, Big Bus) de cada solicitud.
  const bookings = await providerBookings(reqRows.map((r) => r.id));
  // REQ-11667: ¿el operador espera datos del viajero? Solo en solicitudes sin reserva por API.
  const pendientes = new Set<string>();
  const { datosOperadorDeps } = await import("@/reservas-proveedor/deps");
  const { datosPendientes } = await import("@/reservas-proveedor/datos-operador");
  for (const r of reqRows) if (!bookings.get(r.id) && (await datosPendientes(r.ref, e, datosOperadorDeps(process.env)).catch(() => null))) pendientes.add(r.id);
  const requests: TripRequestRow[] = reqRows.map(({ id, ...r }) => ({ ...r, booking: bookings.get(id) ?? null, ...(pendientes.has(id) && { datosPendientes: true }) }));
  return { tours, requests };
}

interface D1All {
  prepare(sql: string): { bind(...v: unknown[]): { all<T>(): Promise<{ results?: T[] }>; first<T>(): Promise<T | null> } };
}

/** REQ-11365: filas de `OctoBooking` por solicitud (la más reciente). Si la tabla no está o falla, Mi cuenta sigue sin ellas. */
// REQ-11365
async function providerBookings(requestIds: string[]): Promise<Map<string, ProviderBookingRow>> {
  const out = new Map<string, ProviderBookingRow>();
  if (!requestIds.length) return out;
  try {
    const d1 = getD1() as unknown as D1All;
    for (let i = 0; i < requestIds.length; i += 90) {
      const lote = requestIds.slice(i, i + 90);
      const { results } = await d1
        .prepare(`SELECT "requestId", "provider", "status", "supplierReference", "delivery" FROM "OctoBooking" WHERE "requestId" IN (${lote.map(() => "?").join(",")}) ORDER BY "createdAt" ASC`)
        .bind(...lote)
        .all<ProviderBookingRow & { requestId: string }>();
      for (const { requestId, ...b } of results ?? []) out.set(requestId, b);
    }
  } catch (e) {
    console.error("[mi-cuenta] reservas con proveedor:", (e as Error)?.message ?? e);
  }
  return out;
}

/** REQ-11365: dependencias reales del voucher de Mi cuenta (Prisma, D1 y la marca de los correos). */
// REQ-11365
export function accountVoucherDeps(): AccountVoucherDeps {
  const prisma = getPrisma();
  const site = (process.env.SITE_URL ?? "").replace(/\/+$/, "");
  const wa = process.env.WHATSAPP_NUMBER?.trim();
  return {
    findRequest: (ref) =>
      prisma.tripRequest.findUnique({
        where: { ref },
        select: { id: true, ref: true, email: true, tripTitle: true, optionName: true, date: true, time: true, hotel: true, language: true, firstName: true, adults: true, children: true, infants: true },
      }),
    findBooking: async (requestId) => (await providerBookings([requestId])).get(requestId) ?? null,
    paidCentavos: async (requestId) => {
      const r = await prisma.payment.aggregate({ where: { requestId, status: "paid" }, _sum: { amountCentavos: true } });
      return r._sum.amountCentavos ?? null;
    },
    marca: { logoUrl: `${site}/brand/logo-tp-oscuro.png`, siteUrl: site, operador: AGENCY_NAME /* REQ-11622 */, ...(wa ? { whatsapp: wa } : {}) },
  };
}

/** REQ-1594 */
export async function updateAccountName(id: string, name: string) {
  await getPrisma().user.update({ where: { id }, data: { name } });
}
/** REQ-1594: borra la cuenta; las reservas viven por correo y no se tocan. */
export async function deleteAccount(id: string) {
  const prisma = getPrisma();
  const u = await prisma.user.findUnique({ where: { id }, select: { role: true } });
  if (!u || u.role !== "CLIENT") return false;
  await prisma.user.delete({ where: { id } });
  return true;
}

/** REQ-11398: dependencias reales de «Cancelar mi reserva» (Tangol): titular por Prisma y cancelación con su cableado. */
// REQ-11398
export function accountSelfCancelDeps(): SelfCancelDeps {
  const prisma = getPrisma();
  return {
    findOwner: (ref) => prisma.tripRequest.findUnique({ where: { ref }, select: { email: true } }),
    cancelDeps: async () => {
      const { tangolCancelDepsFromEnv } = await import("../tangol/cancel-deps");
      return tangolCancelDepsFromEnv(process.env as Record<string, string | undefined>);
    },
  };
}
