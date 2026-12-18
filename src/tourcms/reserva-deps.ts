/**
 * REQ-11174 · Dependencias de `reservarExtimeTrasRetencion` y su gancho `afterHeld` para el webhook de Stripe.
 * Como Tangol (G11 = A): la reserva vive en `OctoBooking` con provider='extime-tourcms' (sin tabla nueva ni migración);
 * el «apartado» es la fila con `uuid` único, así un webhook repetido nunca reserva dos veces.
 * `createExtimeReserveDeps` arma las dependencias con I/O inyectado (probado con dobles); `extimeHeldHookFromEnv`
 * solo cablea D1, Prisma, TourCMS, `settleHold` y los correos, y no agrega nada con EXTIME_TOURCMS_ENABLED apagada.
 */
import type { ExtimeBookingStatus, ExtimeReservaDeps } from "./reserva";
import type { TourcmsApi } from "./api";
import type { SolicitudExtime } from "./lib/reserva-input";
import { extimeBookingUuid } from "./lib/reserva-input";
import { voucherExtime } from "./lib/voucher-email";
import type { SettleInput, SettleResult } from "@/payments/settle";
import mapaExtime from "./data/extime-tcms.json";

export const EXTIME_PROVIDER = "extime-tourcms";
export const EXTIME_PROVEEDOR_ID = "extime-travel";

export interface ExtimeClaimRow {
  id: string; uuid: string; provider: typeof EXTIME_PROVIDER; requestId: string; paymentId: string;
  productId: string; optionId: string; availabilityId: string; status: "RESERVING";
}

export interface ExtimeReserveIo {
  findRequest(ref: string): Promise<(SolicitudExtime & { id: string; tripTitle: string; language: string }) | null>;
  findHeldPaymentId(requestId: string): Promise<string | null>;
  insertClaim(row: ExtimeClaimRow): Promise<boolean>;
  updateBooking(uuid: string, data: { status: ExtimeBookingStatus; supplierReference: string | null; delivery: string | null }): Promise<unknown>;
}

type Mail = { to: string; subject: string; html: string; text: string };

export interface ExtimeReserveOptions {
  enabled: boolean;
  permiteCobrar(): boolean;
  mapa: Record<string, number>;
  io: ExtimeReserveIo;
  api: ExtimeReservaDeps["api"];
  settle(input: SettleInput): Promise<SettleResult>;
  sendTeam(m: { subject: string; html: string; text: string }): Promise<unknown>;
  sendCustomer?(m: Mail): Promise<unknown>;
  voucher?: { logoUrl: string; whatsapp?: string };
}

const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function personas(s: Pick<SolicitudExtime, "adults" | "children" | "infants">, en: boolean): string {
  const p = (n: number, a: string, b: string) => (n ? `${n} ${n === 1 ? a : b}` : "");
  return [p(s.adults, en ? "adult" : "adulto", en ? "adults" : "adultos"), p(s.children, en ? "child" : "niño", en ? "children" : "niños"), p(s.infants, en ? "infant" : "bebé", en ? "infants" : "bebés")].filter(Boolean).join(", ");
}

// REQ-11174
export function createExtimeReserveDeps(o: ExtimeReserveOptions): ExtimeReservaDeps {
  const extra = new Map<string, { tripTitle: string; language: string }>();
  return {
    enabled: o.enabled,
    permiteCobrar: o.permiteCobrar,
    mapa: o.mapa,
    api: o.api,
    async load(ref) {
      const r = await o.io.findRequest(ref);
      if (!r || !r.tripId.startsWith("ext-")) return null;
      const paymentId = await o.io.findHeldPaymentId(r.id);
      if (!paymentId) return null;
      extra.set(ref, { tripTitle: r.tripTitle, language: r.language });
      const { id, tripTitle: _t, language: _l, ...solicitud } = r;
      return { solicitud, requestId: id, paymentId };
    },
    claim: (c) => o.io.insertClaim({
      id: `tcb_${crypto.randomUUID().replace(/-/g, "")}`, uuid: extimeBookingUuid(c.ref), provider: EXTIME_PROVIDER, requestId: c.requestId,
      paymentId: c.paymentId, productId: String(c.tourId), optionId: "", availabilityId: c.date, status: "RESERVING",
    }),
    settle: (i) => o.settle(i),
    saveBooking: (b) => o.io.updateBooking(extimeBookingUuid(b.ref), {
      status: b.status, supplierReference: b.bookingId, delivery: b.pases || b.voucherUrl ? JSON.stringify({ pases: b.pases, voucherUrl: b.voucherUrl }) : null,
    }),
    notifyTeam: (m) => o.sendTeam({ subject: m.subject, text: m.text, html: `<p>${escapeHtml(m.text)}</p>` }),
    ...(o.sendCustomer && o.voucher
      ? {
          notifyCustomer: async (c: Parameters<NonNullable<ExtimeReservaDeps["notifyCustomer"]>>[0]) => {
            const x = extra.get(c.ref);
            if (!c.solicitud.email) return;
            const en = x?.language === "en";
            const m = voucherExtime({
              ref: c.ref, title: x?.tripTitle ?? "", date: c.solicitud.date, time: c.solicitud.time, pax: personas(c.solicitud, en), firstName: c.solicitud.firstName,
              logoUrl: o.voucher!.logoUrl, bookingId: c.bookingId, voucherUrl: c.voucherUrl, lang: en ? "en" : "es", ...(o.voucher!.whatsapp ? { whatsapp: o.voucher!.whatsapp } : {}),
            }, c.pases);
            await o.sendCustomer!({ to: c.solicitud.email, ...m });
          },
        }
      : {}),
  };
}

interface D1Exec {
  prepare(sql: string): { bind(...v: unknown[]): { run(): Promise<unknown> } };
}

/** Gancho `afterHeld`: con la bandera apagada o sin llave no agrega nada (todo sigue como hoy). */
// REQ-11174
export function extimeHeldHookFromEnv(env: Record<string, string | undefined>): { afterHeld?: (ref: string) => Promise<unknown> } {
  if (env.EXTIME_TOURCMS_ENABLED !== "true") return {};
  return {
    async afterHeld(ref) {
      const [{ reservarExtimeTrasRetencion }, deps] = await Promise.all([import("./reserva"), extimeReserveDepsFromEnv(env)]);
      if (!deps) return { ok: false, code: "disabled" };
      const r = await reservarExtimeTrasRetencion(ref, deps);
      console.log(`[extime-reserva] ${ref} → ${r.ok ? r.result : r.code}`);
      return r;
    },
  };
}

/** Cableado real; null sin configuración completa de TourCMS. */
// REQ-11174
export async function extimeReserveDepsFromEnv(env: Record<string, string | undefined>): Promise<ExtimeReservaDeps | null> {
  const [{ getD1, getPrisma }, { createTourcmsApi }, { tourcmsConfig }, { settleHold }, { settleDeps }, { permite }] = await Promise.all([
    import("@/lib/prisma"), import("./api"), import("./lib/config"), import("@/payments/settle"), import("@/payments/deps"),
    import("@/proveedores/lib/publicacion"),
  ]);
  const config = tourcmsConfig(env);
  if (!config) return null;
  const api: TourcmsApi = createTourcmsApi({ config, fetch });
  const sd = settleDeps();
  const prisma = getPrisma();
  const d1 = () => getD1() as unknown as D1Exec;
  const sel = { id: true, ref: true, kind: true, tripId: true, tripTitle: true, date: true, time: true, adults: true, children: true, infants: true, firstName: true, lastName: true, email: true, phone: true, notes: true, language: true } as const;
  return createExtimeReserveDeps({
    enabled: sd.enabled,
    permiteCobrar: () => permite(EXTIME_PROVEEDOR_ID, "cobrar"),
    mapa: mapaExtime,
    io: {
      findRequest: (ref) => prisma.tripRequest.findUnique({ where: { ref }, select: sel }),
      findHeldPaymentId: async (requestId) =>
        (await prisma.payment.findFirst({ where: { requestId, status: "held" }, orderBy: { createdAt: "desc" }, select: { id: true } }))?.id ?? null,
      async insertClaim(row) {
        const cols = Object.keys(row) as (keyof ExtimeClaimRow)[];
        const res = await d1()
          .prepare(`INSERT OR IGNORE INTO "OctoBooking" (${cols.map((c) => `"${c}"`).join(", ")}) VALUES (${cols.map(() => "?").join(", ")})`)
          .bind(...cols.map((c) => row[c]))
          .run();
        return Number((res as { meta?: { changes?: number } })?.meta?.changes ?? 0) > 0;
      },
      updateBooking: (uuid, data) =>
        d1()
          .prepare(`UPDATE "OctoBooking" SET "status" = ?, "supplierReference" = ?, "delivery" = ?, "updatedAt" = CURRENT_TIMESTAMP WHERE "uuid" = ? AND "provider" = '${EXTIME_PROVIDER}'`)
          .bind(data.status, data.supplierReference, data.delivery, uuid)
          .run(),
    },
    api,
    settle: (input) => settleHold(input, sd),
    sendTeam: sd.sendTeam,
    sendCustomer: sd.sendCustomer,
    voucher: { logoUrl: sd.logoUrl, ...(env.WHATSAPP_NUMBER ? { whatsapp: env.WHATSAPP_NUMBER } : {}) },
  });
}
