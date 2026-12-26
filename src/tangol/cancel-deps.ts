/**
 * REQ-11343 · Dependencias de `cancelTangolBooking` (REQ-10562) para cancelar desde el sitio una reserva de Tangol.
 * `createTangolCancelDeps` arma `CancelDeps` con I/O inyectado (probado con dobles); `tangolCancelDepsFromEnv` solo
 * cablea D1, Prisma, la pasarela de Tangol y los correos de pagos. La reserva vive en `OctoBooking` (provider='tangol').
 * Estados: CONFIRMED → CANCELLING (apartado único, nunca dos CancelBooking) → CANCELLED; si Tangol rechaza, vuelve a CONFIRMED.
 * El plazo sin cargo sale de `HoursCancelation` de la opción, leído en vivo con GetTourRates; sin dato → asesor.
 * El reembolso no se hace aquí: el PO lo dispara en el gestor cuando Tangol devuelve (regla del PO, 11-12-2026).
 */
import type { CancelDeps, TangolBookingToCancel } from "./cancel";
import type { BookingDetailsResult, CancelBookingResult } from "./lib/booking";
import { singleCancellation } from "@/ficha/lib/cancellation"; // REQ-11835
import { cancellationHours } from "@/tours/lib/practical-info"; // REQ-11835
import { correoCancelacionTangol } from "./lib/cancel-email";

export interface CancelRequestRow {
  id: string;
  tripTitle: string;
  date: string;
  firstName: string;
  email: string;
  language: string | null;
}

export interface CancelBookingRow {
  uuid: string;
  status: string;
  supplierReference: string | null;
  delivery: string | null;
  productId: string;
  optionId: string;
  availabilityId: string;
}

export interface CancelIo {
  findRequest(ref: string): Promise<CancelRequestRow | null>;
  /** La fila de Tangol más reciente de la solicitud. */
  findBooking(requestId: string): Promise<CancelBookingRow | null>;
  /** Cambia el estado solo si sigue en `from`; true si cambió (así un doble clic no cancela dos veces). */
  setStatus(uuid: string, from: string, to: string): Promise<boolean>;
  /** REQ-11835: la política guardada en la ficha del tour; el plazo que vio el cliente también cuenta. */
  findPolicy?(tourId: number): Promise<{ cancellationPolicy: string | null; availabilityRules: string | null } | null>;
}

export interface TangolCancelOptions {
  enabled: boolean;
  io: CancelIo;
  api: {
    cancelBooking(p: { bookingReference: string; bookingConfirmation: string; currency: string; modoTest?: boolean; comments?: string }): Promise<CancelBookingResult>;
    getBookingDetails(p: { bookingReference?: string; bookingConfirmation?: string }): Promise<BookingDetailsResult>;
    getTourRates(p: { tourId: number; languageCode: string; currency: string }): Promise<{ options: { code: string; hoursCancelation?: number | null }[] }>;
  };
  now?: () => Date;
  sendTeam(m: { subject: string; html: string; text: string }): Promise<unknown>;
  sendCustomer?(m: { to: string; subject: string; html: string; text: string }): Promise<unknown>;
  logoUrl: string;
  /** REQ-11178 REQ-11389: WhatsApp del sitio para el botón de Mila del correo de cancelación. */
  whatsapp?: string;
}

const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** `delivery` guarda `{ modoTest }`; sin dato se trata como prueba (nunca se cancela en real algo que no se sabe real). */
function modoTestDe(delivery: string | null): boolean | null {
  if (!delivery) return null;
  try {
    const v = (JSON.parse(delivery) as { modoTest?: unknown })?.modoTest;
    return typeof v === "boolean" ? v : null;
  } catch {
    return null;
  }
}

// REQ-11343
export function createTangolCancelDeps(o: TangolCancelOptions): CancelDeps {
  const cargado = new Map<string, { uuid: string; request: CancelRequestRow }>();
  return {
    enabled: o.enabled,
    now: o.now ?? (() => new Date()),
    async loadBooking(ref): Promise<TangolBookingToCancel | null> {
      const request = await o.io.findRequest(ref);
      if (!request) return null;
      const b = await o.io.findBooking(request.id);
      if (!b) return null;
      cargado.set(ref, { uuid: b.uuid, request });
      let hoursCancelation: number | null = null;
      const tourId = Number(b.productId);
      if (Number.isInteger(tourId) && tourId > 0) {
        try {
          const rates = await o.api.getTourRates({ tourId, languageCode: /^en/i.test(request.language ?? "") ? "ENG" : "ESP", currency: "USD" });
          hoursCancelation = rates.options.find((x) => x.code === b.optionId)?.hoursCancelation ?? null;
          // REQ-11835: la ficha dice el plazo más estricto (texto y opciones); cancelar «sin cargo» no puede prometer más que ella.
          if (hoursCancelation !== null) {
            const f = await o.io.findPolicy?.(tourId);
            if (f) hoursCancelation = Math.max(hoursCancelation, singleCancellation({ structuredHours: cancellationHours(f.availabilityRules ? JSON.parse(f.availabilityRules) : null), text: f.cancellationPolicy }).hours ?? 0);
          }
        } catch (e) {
          hoursCancelation = null; // sin el dato completo no se promete «sin cargo»: lo ve una persona
          console.error(`[tangol-cancelar] plazo de ${ref}:`, (e as Error).message);
        }
      }
      return { bookingReference: ref, bookingConfirmation: b.supplierReference, currency: "USD", tourDate: b.availabilityId, hoursCancelation, status: b.status, modoTest: modoTestDe(b.delivery) };
    },
    async claimCancel(ref) {
      const c = cargado.get(ref);
      return c ? o.io.setStatus(c.uuid, "CONFIRMED", "CANCELLING") : false;
    },
    cancelBooking: (p) => o.api.cancelBooking({ ...p, comments: "Cancelación pedida desde Travel Puzzle" }),
    getBookingDetails: (p) => o.api.getBookingDetails(p),
    async markCanceled({ ref }) {
      const c = cargado.get(ref);
      if (c) await o.io.setStatus(c.uuid, "CANCELLING", "CANCELLED");
    },
    async releaseClaim(ref) {
      const c = cargado.get(ref);
      if (c) await o.io.setStatus(c.uuid, "CANCELLING", "CONFIRMED");
    },
    notifyTeam: (m) => o.sendTeam({ subject: m.subject, text: m.text, html: `<p>${escapeHtml(m.text)}</p>` }),
    ...(o.sendCustomer
      ? {
          async notifyCustomer({ ref, bookingConfirmation }: { ref: string; bookingConfirmation: string }) {
            const r = cargado.get(ref)?.request;
            if (!r?.email) return;
            const m = correoCancelacionTangol({ ref, bookingConfirmation, tripTitle: r.tripTitle, date: r.date, firstName: r.firstName, language: r.language, logoUrl: o.logoUrl, whatsapp: o.whatsapp /* REQ-11178 */ });
            await o.sendCustomer!({ to: r.email, ...m });
          },
        }
      : {}),
  };
}

interface D1Exec {
  prepare(sql: string): { bind(...v: unknown[]): { run(): Promise<unknown>; first<T>(): Promise<T | null> } };
}

/** Cableado real: solo con `TANGOL_RESERVA_AUTO_ENABLED` = "true" (la misma bandera que reserva solo; REQ-10566). */
// REQ-11343
export async function tangolCancelDepsFromEnv(env: Record<string, string | undefined>): Promise<CancelDeps> {
  const [{ getD1, getPrisma }, { createTangolApi }, { tangolConfig }, { settleDeps }, { isTangolReserveOn }] = await Promise.all([
    import("@/lib/prisma"), import("./api"), import("./lib/config"), import("../payments/deps"), import("./lib/reserve-flag"),
  ]);
  const config = tangolConfig(env);
  const api = config ? createTangolApi({ config, fetch }) : null;
  const sd = settleDeps();
  const prisma = getPrisma();
  const d1 = () => getD1() as unknown as D1Exec;
  return createTangolCancelDeps({
    enabled: isTangolReserveOn(env.TANGOL_RESERVA_AUTO_ENABLED) && api !== null,
    io: {
      findRequest: (ref) => prisma.tripRequest.findUnique({ where: { ref }, select: { id: true, tripTitle: true, date: true, firstName: true, email: true, language: true } }),
      findBooking: (requestId) =>
        d1()
          .prepare(`SELECT "uuid", "status", "supplierReference", "delivery", "productId", "optionId", "availabilityId" FROM "OctoBooking" WHERE "requestId" = ? AND "provider" = 'tangol' ORDER BY "createdAt" DESC LIMIT 1`)
          .bind(requestId)
          .first<CancelBookingRow>(),
      findPolicy: (tourId) =>
        d1().prepare(`SELECT "cancellationPolicy", "availabilityRules" FROM "Tour" WHERE "providerId" = 'tangol' AND "externalId" = ?`).bind(tourId).first<{ cancellationPolicy: string | null; availabilityRules: string | null }>(), // REQ-11835
      async setStatus(uuid, from, to) {
        const res = await d1()
          .prepare(`UPDATE "OctoBooking" SET "status" = ?, "updatedAt" = CURRENT_TIMESTAMP WHERE "uuid" = ? AND "provider" = 'tangol' AND "status" = ?`)
          .bind(to, uuid, from)
          .run();
        return Number((res as { meta?: { changes?: number } })?.meta?.changes ?? 0) > 0;
      },
    },
    api: {
      cancelBooking: (p) => api!.cancelBooking(p),
      getBookingDetails: (p) => api!.getBookingDetails(p),
      getTourRates: (p) => api!.getTourRates(p),
    },
    sendTeam: sd.sendTeam,
    sendCustomer: sd.sendCustomer,
    logoUrl: sd.logoUrl,
    ...(sd.whatsapp ? { whatsapp: sd.whatsapp } : {}), // REQ-11178
  });
}
