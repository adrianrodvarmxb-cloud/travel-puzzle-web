/**
 * REQ-11335 · I/O de la página final de la reserva en línea: lee la solicitud, su último pago y la reserva con el
 * proveedor (OctoBooking, `provider` tangol) y entrega los datos a `reservaConfirmadaView` (puro). Solo tours de Tangol
 * (el proveedor del tour): cualquier otra solicitud devuelve null y la página de gracias sigue como hoy.
 */
import type { ReservaEnLineaDatos } from "./lib/reserva-confirmada";

const TANGOL = "tangol";
const FOLIO = /^SOL-\d{8}-[A-Z0-9]{4}$/;

export interface ReservaConfirmadaIo {
  findRequest(ref: string): Promise<{ id: string; ref: string; tripId: string; tripTitle: string; optionName: string | null; date: string; time: string; adults: number; children: number; infants: number; firstName: string } | null>;
  providerOfTour(tripId: string): Promise<string | null>;
  lastPayment(requestId: string): Promise<{ status: string; amountCentavos: number } | null>;
  booking(requestId: string): Promise<{ status: string; supplierReference: string | null } | null>;
}

// REQ-11335
export async function loadReservaEnLinea(ref: string, io: ReservaConfirmadaIo): Promise<ReservaEnLineaDatos | null> {
  if (!FOLIO.test(ref)) return null;
  const r = await io.findRequest(ref);
  if (!r) return null;
  const provider = (await io.providerOfTour(r.tripId)) ?? "";
  if (provider.trim().toLowerCase() !== TANGOL) return null;
  const [payment, booking] = await Promise.all([io.lastPayment(r.id), io.booking(r.id)]);
  return { ref: r.ref, tripTitle: r.tripTitle, optionName: r.optionName, date: r.date, time: r.time, adults: r.adults, children: r.children, infants: r.infants, firstName: r.firstName, booking, payment };
}

/** Cableado real: Prisma para la solicitud, el tour y el pago; D1 directo para OctoBooking (no está en el esquema de Prisma). */
// REQ-11335
export async function reservaConfirmadaIo(): Promise<ReservaConfirmadaIo> {
  const { getPrisma, getD1 } = await import("@/lib/prisma");
  const prisma = getPrisma();
  return {
    findRequest: (ref) => prisma.tripRequest.findUnique({ where: { ref }, select: { id: true, ref: true, tripId: true, tripTitle: true, optionName: true, date: true, time: true, adults: true, children: true, infants: true, firstName: true } }),
    providerOfTour: async (tripId) => (await prisma.tour.findUnique({ where: { id: tripId }, select: { providerId: true } }))?.providerId ?? null,
    lastPayment: async (requestId) => (await prisma.payment.findFirst({ where: { requestId }, orderBy: { createdAt: "desc" }, select: { status: true, amountCentavos: true } })) ?? null,
    booking: async (requestId) => {
      const d1 = getD1() as unknown as { prepare(sql: string): { bind(...v: unknown[]): { first<T>(): Promise<T | null> } } };
      const row = await d1.prepare('SELECT "status", "supplierReference" FROM "OctoBooking" WHERE "requestId" = ? AND "provider" = ? ORDER BY "createdAt" DESC LIMIT 1').bind(requestId, TANGOL).first<{ status: string; supplierReference: string | null }>();
      return row ?? null;
    },
  };
}
