import type { DetalleLang } from "@/acompanamiento/lib/detalle"; // REQ-11539
import { idiomaCompra } from "@/i18n/lib/locales"; // REQ-11537
/**
 * Ola 8, PR 4c-ii · Dependencias de `reserveAfterHold` (REQ-10565) para conectarlo al aviso «held» del webhook de
 * Stripe (REQ-10566). `createTangolReserveDeps` arma `ReserveDeps` con I/O inyectado (probado con dobles);
 * `tangolReserveDepsFromEnv` solo cablea D1, Prisma, la pasarela de Tangol, `settleHold` y el correo del equipo.
 * G11 = A: la reserva vive en `OctoBooking` con provider='tangol' (sin tabla nueva ni migración); el «apartado»
 * es la fila con `uuid` único, así un webhook repetido nunca dispara un segundo `MakeBooking`.
 */
import type { CapturedBooking, ReserveDeps, TangolBookingStatus } from "./booking";
import type { BookingDetailsResult, MakeBookingInput, MakeBookingResult } from "./lib/booking";
import { conFormatoTangol, tangolBookingInput, tangolBookingUuid, type TangolRequestForBooking } from "./lib/booking-input";
import { voucherDesdeReserva, voucherTangol, type VoucherRequest } from "./lib/voucher"; // REQ-11325
import type { SettleInput, SettleResult } from "../payments/settle";
import type { DetalleTour } from "@/acompanamiento/lib/detalle";
import { calendarioDeViaje } from "@/acompanamiento/lib/calendario";
import { TERMINOS } from "@/legal/lib/terminos";
import { avisoMilaCompra } from "@/acompanamiento/lib/aviso-mila";
import type { CuerpoAvisoMila } from "@/reservas-proveedor/lib/aviso-cliente";

/** REQ-11325: lo que el voucher toma de `TripRequest` además de lo de la reserva; opcional para no romper el cableado viejo. */
type RequestVoucherExtras = Partial<Pick<VoucherRequest, "tripTitle" | "firstName" | "time">> & { tripId?: string; lastName?: string };

export interface ClaimRow {
  id: string;
  uuid: string;
  provider: "tangol";
  requestId: string;
  paymentId: string;
  productId: string;
  optionId: string;
  availabilityId: string;
  status: "RESERVING";
}

export interface ReserveIo {
  findRequest(ref: string): Promise<(TangolRequestForBooking & { id: string } & RequestVoucherExtras) | null>;
  /** Pago retenido vigente de la solicitud; null si no hay (no se reserva). */
  findHeldPaymentId(requestId: string): Promise<string | null>;
  /** Inserta la fila solo si no existe su `uuid`; false si ya estaba (otro intento). */
  insertClaim(row: ClaimRow): Promise<boolean>;
  updateBooking(uuid: string, data: { status: TangolBookingStatus; supplierReference: string | null; delivery: string | null }): Promise<unknown>;
}

export interface TangolReserveOptions {
  enabled: boolean;
  io: ReserveIo;
  api: {
    makeBooking(input: MakeBookingInput): Promise<MakeBookingResult>;
    getBookingDetails(p: { bookingReference: string }): Promise<BookingDetailsResult>;
    /** REQ-11300: tarifas de la opción, para sacar el id del servicio y la hora de salida antes de reservar. */
    getTourRates(p: { tourId: number; languageCode: string; currency: string }): Promise<RatesForBooking>;
  };
  now?: () => Date;
  /** REQ-11304: true = reserva REAL (`modoTest: false`); la pasarela además exige TANGOL_BOOKING_LIVE. Sin ella, ModoTest. */
  real?: boolean;
  settle(input: SettleInput): Promise<SettleResult>;
  sendTeam(m: { subject: string; html: string; text: string }): Promise<unknown>;
  /** REQ-11325: correo al cliente (mismo remitente que los correos de pagos). Sin él, no hay voucher. */
  sendCustomer?(m: { to: string; subject: string; html: string; text: string; attachments?: { filename: string; content: string; contentType?: string }[] }): Promise<unknown>;
  /** REQ-11325: marca del voucher (logo y sitio de los correos de pagos; WhatsApp del sitio). */
  voucher?: { logoUrl: string; siteUrl: string; whatsapp?: string; empresa?: string };
  /**
   * REQ-11357 · REQ-11358: ficha del tour (punto de encuentro, duración, idioma, qué llevar) y zona del destino para el
   * voucher y su calendario (.ics). Opcional: sin ella el voucher sale como antes. Nunca debe lanzar.
   */
  contextoVoucher?(p: { tripId: string; optionId: string | null; lang: DetalleLang /* REQ-11539 */ }): Promise<{ detalle: DetalleTour | null; zona: string | null }>;
  /** REQ-11358: organizador del .ics (EMAIL_FROM). */
  organizerEmail?: string;
  /** REQ-11415: aviso «confirmada» a Mila (WhatsApp) junto al voucher; opcional (AVISOS_MILA_POSTCOMPRA_ON). Nunca debe lanzar. */
  avisarMila?(c: CuerpoAvisoMila): Promise<unknown>;
}

const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Lo que la reserva necesita de `parseTourRates` (REQ-11300; REQ-11325: también el plazo de cancelación). */
export interface RatesForBooking {
  options: { code: string; startTime?: string | null; hoursCancelation?: number | null }[];
  rates: { option: string; serviceId?: number | null }[];
}

/** REQ-11325: lo que el voucher toma de la tarifa leída antes de reservar (sin otra llamada a Tangol). */
export interface TarifaReservada { startTime: string | null; hoursCancelation: number | null }

/** REQ-11300: MakeBooking con el formato que Tangol confirma; sin id de servicio en las tarifas, falla (la reserva pasa a revisión). */
// REQ-11300
export async function conDatosDeTarifas(input: MakeBookingInput, api: Pick<TangolReserveOptions["api"], "getTourRates">, now: Date, tarifa?: (t: TarifaReservada) => void): Promise<MakeBookingInput> {
  const rates = await api.getTourRates({ tourId: input.tour.tourId, languageCode: input.languageCode, currency: "USD" });
  const rate = rates.rates.find((r) => r.option === input.tour.optionCode && r.serviceId);
  if (!rate?.serviceId) throw new Error(`Tangol: la opción ${input.tour.optionCode} del tour ${input.tour.tourId} no trae id de servicio en las tarifas`);
  const option = rates.options.find((x) => x.code === input.tour.optionCode);
  tarifa?.({ startTime: option?.startTime ?? null, hoursCancelation: option?.hoursCancelation ?? null }); // REQ-11325
  return conFormatoTangol(input, { serviceId: rate.serviceId, startTime: option?.startTime ?? null, now });
}

// REQ-10566
export function createTangolReserveDeps(o: TangolReserveOptions): ReserveDeps {
  const loaded = new Map<string, { input: MakeBookingInput; requestId: string; paymentId: string; request: VoucherRequest & { email: string }; tarifa: TarifaReservada | null; tripId: string | null; optionId: string | null; lastName: string; phone: string }>();
  const now = o.now ?? (() => new Date());
  return {
    enabled: o.enabled,
    async loadInput(ref) {
      const r = await o.io.findRequest(ref);
      if (!r) return null;
      const base = tangolBookingInput(r);
      if (!base) return null;
      const input: MakeBookingInput = o.real === true ? { ...base, modoTest: false } : base; // REQ-11304
      const paymentId = await o.io.findHeldPaymentId(r.id);
      if (!paymentId) return null;
      // REQ-11325: lo que el voucher toma de la solicitud (sin otra lectura de base).
      const request = { ref: r.ref, tripTitle: r.tripTitle ?? "", optionName: r.optionName, date: r.date, time: r.time ?? "", hotel: r.hotel, language: r.language, firstName: r.firstName ?? "", adults: r.adults, children: r.children, infants: r.infants, email: r.email };
      loaded.set(ref, { input, requestId: r.id, paymentId, request, tarifa: null, tripId: r.tripId ?? null, optionId: r.optionId ?? null, lastName: r.lastName ?? "", phone: r.phone ?? "" });
      return input;
    },
    async claim(ref) {
      const l = loaded.get(ref);
      if (!l) return false;
      return o.io.insertClaim({
        id: `tgb_${crypto.randomUUID().replace(/-/g, "")}`,
        uuid: tangolBookingUuid(ref),
        provider: "tangol",
        requestId: l.requestId,
        paymentId: l.paymentId,
        productId: String(l.input.tour.tourId),
        optionId: l.input.tour.optionCode,
        availabilityId: l.input.tour.date,
        status: "RESERVING",
      });
    },
    // REQ-11300; REQ-11325: la tarifa leída (hora de salida y plazo de cancelación) se guarda para el voucher.
    makeBooking: async (input) => o.api.makeBooking(await conDatosDeTarifas(input, o.api, now(), (t) => { const l = loaded.get(input.bookingReference); if (l) l.tarifa = t; })),
    getBookingDetails: (p) => o.api.getBookingDetails(p),
    settle: (input) => o.settle(input),
    saveBooking: (b) =>
      o.io.updateBooking(tangolBookingUuid(b.ref), {
        status: b.status,
        supplierReference: b.bookingConfirmation,
        delivery: b.modoTest === null ? null : JSON.stringify({ modoTest: b.modoTest }),
      }),
    notifyTeam: (m) => o.sendTeam({ subject: m.subject, text: m.text, html: `<p>${escapeHtml(m.text)}</p>` }),
    // REQ-11325: voucher al cliente al cobrar; solo con correo al cliente y marca cableados.
    ...(o.sendCustomer && o.voucher
      ? {
          notifyCustomer: async (c: CapturedBooking) => {
            const l = loaded.get(c.ref);
            if (!l || !l.request.email) throw new Error("sin correo del cliente para el voucher"); // REQ-11641
            const { email, ...request } = l.request;
            // REQ-11357 · REQ-11358: datos de la ficha y calendario; si algo falla, el voucher sale como antes.
            const ctx = o.contextoVoucher && l.tripId ? await o.contextoVoucher({ tripId: l.tripId, optionId: l.optionId, lang: idiomaCompra(request.language) /* REQ-11539 */ }).catch(() => null) : null;
            const base = voucherDesdeReserva({ request, input: c.input, made: c.made, bookingConfirmation: c.bookingConfirmation, centavos: c.centavos, original: c.original ?? null /* REQ-11458 */, tarifa: l.tarifa, marca: o.voucher!, detalle: ctx?.detalle ?? null });
            const cal = calendarioDeViaje({
              ref: base.ref, titulo: base.tourTitle, fecha: base.date, hora: base.time, duracionMin: ctx?.detalle?.duracionMin ?? null, zona: ctx?.zona ?? null,
              lugar: base.pickUpLocation ?? ctx?.detalle?.puntoEncuentro ?? null, descripcion: `Travel Puzzle · ${base.ref} · ${base.bookingConfirmation}`,
              organizador: o.organizerEmail ?? "reservas@travelpuzzle.com.mx", email, nombre: `${request.firstName} ${l.lastName}`.trim(), now: now().getTime(),
            });
            const v = voucherTangol({ ...base, ...(cal.enlaces ? { calendario: cal.enlaces } : {}) });
            await o.sendCustomer!({ to: email, ...v, ...(cal.adjunto ? { attachments: [cal.adjunto] } : {}) });
            // REQ-11415: el mismo «¡Confirmado!» por WhatsApp con Mila (folio del sitio, número de Tangol, hora y punto).
            const cuerpo = o.avisarMila ? avisoMilaCompra({ ref: base.ref, telefono: l.phone, idioma: idiomaCompra(request.language) /* REQ-11541 */, nombre: request.firstName, viaje: base.tourTitle, fecha: base.date,
              hora: base.time, personas: request.adults + request.children + request.infants, confirmacion: c.bookingConfirmation,
              puntoEncuentro: base.pickUpLocation ?? ctx?.detalle?.puntoEncuentro ?? null }) : null;
            if (cuerpo) await o.avisarMila!(cuerpo).catch((e) => console.error(`[tangol-reserva] aviso a Mila ${c.ref}:`, (e as Error).message));
          },
        }
      : {}),
  };
}

interface D1Exec {
  prepare(sql: string): { bind(...v: unknown[]): { run(): Promise<{ meta?: { changes?: number } } | unknown> } };
}

/** Cableado real (solo lo llama el webhook con `TANGOL_RESERVA_AUTO_ENABLED` = "true"). */
// REQ-10566
export async function tangolReserveDepsFromEnv(env: Record<string, string | undefined>): Promise<ReserveDeps> {
  const [{ getD1, getPrisma }, { createTangolApi }, { tangolConfig }, { settleHold }, { settleDeps }, { isTangolReserveOn }, { avisoMilaPostcompra }] = await Promise.all([
    import("@/lib/prisma"), import("./api"), import("./lib/config"), import("../payments/settle"), import("../payments/deps"), import("./lib/reserve-flag"),
    import("@/acompanamiento/aviso-mila"), // REQ-11415
  ]);
  const config = tangolConfig(env);
  const sd = settleDeps();
  const organizador = (await import("@/booking/tour-summary")).calendarFromEnv(env)?.organizerEmail; // REQ-11358
  const prisma = getPrisma();
  const d1 = () => getD1() as unknown as D1Exec;
  const api = config ? createTangolApi({ config, fetch }) : null;
  // REQ-11325: tripTitle, firstName y time solo los usa el voucher.
  const sel = { id: true, ref: true, kind: true, date: true, optionId: true, optionName: true, adults: true, children: true, infants: true, email: true, phone: true, hotel: true, comments: true, language: true, notes: true, tripTitle: true, firstName: true, time: true, tripId: true, lastName: true } as const;
  return createTangolReserveDeps({
    enabled: isTangolReserveOn(env.TANGOL_RESERVA_AUTO_ENABLED) && api !== null && sd.enabled,
    // REQ-11304: con la reserva automática encendida, la reserva es real (no ModoTest); el segundo candado es TANGOL_BOOKING_LIVE en la pasarela.
    real: isTangolReserveOn(env.TANGOL_RESERVA_AUTO_ENABLED),
    io: {
      findRequest: (ref) => prisma.tripRequest.findUnique({ where: { ref }, select: sel }),
      findHeldPaymentId: async (requestId) =>
        (await prisma.payment.findFirst({ where: { requestId, status: "held" }, orderBy: { createdAt: "desc" }, select: { id: true } }))?.id ?? null,
      async insertClaim(row) {
        const cols = Object.keys(row) as (keyof ClaimRow)[];
        const res = await d1()
          .prepare(`INSERT OR IGNORE INTO "OctoBooking" (${cols.map((c) => `"${c}"`).join(", ")}) VALUES (${cols.map(() => "?").join(", ")})`)
          .bind(...cols.map((c) => row[c]))
          .run();
        return Number((res as { meta?: { changes?: number } })?.meta?.changes ?? 0) > 0;
      },
      updateBooking: (uuid, data) =>
        d1()
          .prepare(`UPDATE "OctoBooking" SET "status" = ?, "supplierReference" = ?, "delivery" = ?, "updatedAt" = CURRENT_TIMESTAMP WHERE "uuid" = ? AND "provider" = 'tangol'`)
          .bind(data.status, data.supplierReference, data.delivery, uuid)
          .run(),
    },
    api: {
      makeBooking: (input) => api!.makeBooking(input),
      getBookingDetails: (p) => api!.getBookingDetails(p),
      getTourRates: (p) => api!.getTourRates(p), // REQ-11300
    },
    settle: (input) => settleHold(input, sd),
    sendTeam: sd.sendTeam,
    // REQ-11325: el voucher sale por el mismo remitente, logo y sitio que los correos de pagos; WhatsApp del sitio.
    sendCustomer: sd.sendCustomer,
    // REQ-11339: la constancia de contratación del voucher usa los mismos datos de la agencia que el correo de pago (REQ-3523).
    voucher: { logoUrl: sd.logoUrl, siteUrl: sd.siteUrl, ...(env.WHATSAPP_NUMBER ? { whatsapp: env.WHATSAPP_NUMBER } : {}), empresa: TERMINOS.split("\n")[0].trim() },
    // REQ-11357 · REQ-11358
    contextoVoucher: async (p) => (await import("@/acompanamiento/deps")).contextoDeSolicitud(p.tripId, p.optionId, p.lang),
    ...(organizador ? { organizerEmail: organizador } : {}),
    ...(avisoMilaPostcompra(env) ? { avisarMila: avisoMilaPostcompra(env)! } : {}), // REQ-11415 (apagado en código)
  });
}

/**
 * Gancho `afterHeld` del webhook (REQ-10566): con la bandera apagada no agrega nada y el aviso «held» queda como hoy
 * (el equipo reserva a mano). Encendida, reserva con Tangol; si no es de Tangol, `reserveAfterHold` no hace nada.
 */
// REQ-10566
export function tangolHeldHookFromEnv(
  env: Record<string, string | undefined>,
  load: (env: Record<string, string | undefined>) => Promise<ReserveDeps> = tangolReserveDepsFromEnv,
): { afterHeld?: (ref: string) => Promise<unknown> } {
  if (env.TANGOL_RESERVA_AUTO_ENABLED !== "true") return {};
  return {
    async afterHeld(ref) {
      const { reserveAfterHold } = await import("./booking");
      const r = await reserveAfterHold(ref, await load(env));
      console.log(`[tangol-reserva] ${ref} → ${r.ok ? r.result : r.code}`);
      return r;
    },
  };
}
