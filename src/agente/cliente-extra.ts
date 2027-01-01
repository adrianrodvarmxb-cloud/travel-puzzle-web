/**
 * I/O · frente #1206: lo que /api/agente/cliente agrega a cada reserva del titular, después de la respuesta base (REQ-11175
 * y #1202), sin tocar su verificación. Dependencias por parámetro; `clienteExtraDeps` arma las reales (D1). Si una lectura
 * falla, esa parte no sale (no se inventa nada) y el resto sigue.
 * - REQ-11353: estado de la solicitud al proveedor (enviada, confirmada, sin lugar, vencida, cancelada, cambio pedido), número
 *   del operador, fecha límite de respuesta y punto de encuentro, dentro del bloque `servicio` (el mismo de #1202).
 * - REQ-11355: los boletos de OctoBooking.delivery (Big Bus/OCTO) en `boletos`.
 * - REQ-11350: política de los tours de catálogo (Tangol) cuando la reserva no viene de un Trip.
 * - REQ-11351: términos del convenio del proveedor; si traen tramos, mandan sobre la ficha.
 * - REQ-11354: reservas de FREETOUR del titular con su liga de autogestión (detrás de FREETOUR_CHATBOT_ENABLED).
 */
import { evaluarPolitica } from "./lib/politica";
import { zonasDeViajes } from "./zonas"; // REQ-12341
import { textoPases } from "@/booking/lib/pases";
import { estadoConProveedor, freetourDelTitular, pasesDeReservaApi, politicaDeTour, resumenFreetour, type FilaFreetour, type FilaSolicitudProveedor, type TerminosProveedor } from "./lib/estado-proveedor";

export interface ViajeTitular { id: string; ref: string; tripId: string | null; tripTitle: string; date: string; time: string; status: string; email: string; phone: string }

export interface DepsClienteExtra {
  ahora: Date;
  siteUrl: string;
  /** FREETOUR_CHATBOT_ENABLED (REQ-11179): sin ella, Mila no ve FREETOUR. */
  freetour: boolean;
  viajes(refs: string[]): Promise<ViajeTitular[]>;
  solicitudes(ref: string): Promise<FilaSolicitudProveedor[]>;
  reservasApi(ids: string[]): Promise<Map<string, { provider: string; status: string; delivery: string | null }>>;
  /** Tours (no Trip) por id: reglas de disponibilidad y política en texto. */
  tours(ids: string[]): Promise<Map<string, { availabilityRules: unknown; cancellationPolicy: unknown; providerId?: unknown; externalId?: unknown }>>;
  /** Términos del convenio del proveedor de cada Trip (null si no hay). */
  terminos(tripIds: string[]): Promise<Map<string, TerminosProveedor>>;
  /** REQ-12341: zona horaria del destino de cada viaje o tour. */
  zonas(tripIds: string[]): Promise<Map<string, string | null>>;
  freetourCandidatas(q: { telefono?: string; folio?: string; correos: string[] }): Promise<FilaFreetour[]>;
  log?: (m: string) => void;
}

type Reserva = Record<string, unknown> & { folio?: string; servicio?: Record<string, unknown> };
type Cuerpo = Record<string, unknown> & { ok?: boolean; reservas?: Reserva[] };

const intento = async <T,>(d: DepsClienteExtra, que: string, f: () => Promise<T>, def: T): Promise<T> => {
  try { return await f(); } catch (e) { d.log?.(`[agente] ${que}: ${(e as Error).message}`); return def; }
};

// REQ-11350, REQ-11351, REQ-11353, REQ-11354, REQ-11355
export async function enriquecerCliente(body: Cuerpo, q: { telefono?: string; folio?: string; correo?: string }, d: DepsClienteExtra): Promise<Cuerpo> {
  const reservas = Array.isArray(body.reservas) ? body.reservas : [];
  const refs = reservas.map((r) => String(r.folio ?? "")).filter(Boolean);
  const viajes = refs.length ? await intento(d, "viajes", () => d.viajes(refs), [] as ViajeTitular[]) : [];
  const porRef = new Map(viajes.map((v) => [v.ref.toUpperCase(), v]));
  const ids = viajes.map((v) => v.id);
  const tripIds = [...new Set(viajes.map((v) => v.tripId).filter((x): x is string => !!x))];
  const [api, tours, terminos, zonas] = await Promise.all([
    ids.length ? intento(d, "reservas por API", () => d.reservasApi(ids), new Map()) : Promise.resolve(new Map()),
    tripIds.length ? intento(d, "tours", () => d.tours(tripIds), new Map()) : Promise.resolve(new Map()),
    tripIds.length ? intento(d, "términos del proveedor", () => d.terminos(tripIds), new Map()) : Promise.resolve(new Map()),
    tripIds.length ? intento(d, "zona del destino", () => d.zonas(tripIds), new Map<string, string | null>()) : Promise.resolve(new Map<string, string | null>()), // REQ-12341
  ]);

  const nuevas: Reserva[] = [];
  for (const r of reservas) {
    const v = porRef.get(String(r.folio ?? "").toUpperCase());
    if (!v) { nuevas.push(r); continue; }
    const extra: Reserva = { ...r };
    // REQ-11353: en el mismo bloque `servicio` que usa #1202.
    const est = estadoConProveedor(await intento(d, "solicitud al proveedor", () => d.solicitudes(v.ref), [] as FilaSolicitudProveedor[]));
    if (est) extra.servicio = { ...(r.servicio ?? {}), solicitudConOperador: est };
    // REQ-11355
    if (!extra.boletos) { const p = pasesDeReservaApi(api.get(v.id), v.tripTitle); if (p) extra.boletos = textoPases(p); }
    // REQ-11351: convenio (con tramos) > ficha.
    const conv = v.tripId ? terminos.get(v.tripId) : undefined;
    const abierta = v.status !== "closed";
    if (conv) {
      const deFicha = extra.cancelacionYCambios as { segunProveedor?: true } | undefined;
      if (conv.politica && abierta && !deFicha?.segunProveedor) extra.cancelacionYCambios = { ...evaluarPolitica(conv.politica, { date: v.date, time: v.time, zona: zonas.get(v.tripId!) }, d.ahora), politica: `${conv.cancelacion} Cambios: ${conv.cambios}`, fuente: "convenio" };
      // REQ-11835: al cliente, el plazo que vio en la ficha (puede cerrar antes que el del operador); el del operador, solo si no hay ficha.
      else if (deFicha) extra.cancelacionYCambios = { ...deFicha, fuente: "ficha", nota: "El reembolso sale solo por lo que el operador devuelva." };
      else extra.terminosDelOperador = { cancelacion: conv.cancelacion, cambios: conv.cambios };
    }
    // REQ-11350: Tangol y demás tours de catálogo: la política del Tour.
    const t = v.tripId ? tours.get(v.tripId) : undefined;
    if (t && !extra.cancelacionYCambios && !conv) {
      const pt = politicaDeTour(t);
      if (pt.politica && abierta) extra.cancelacionYCambios = { ...evaluarPolitica(pt.politica, { date: v.date, time: v.time, zona: zonas.get(v.tripId!) }, d.ahora), fuente: "tour" };
      else if (pt.texto) extra.politicaDelOperador = pt.texto;
    }
    nuevas.push(extra);
  }

  // REQ-11354: FREETOUR (skill cumplimiento-freetour: solo atención de reservas ya hechas, con su liga; sin promoción).
  let ft: ReturnType<typeof resumenFreetour>[] = [];
  if (d.freetour) {
    const correos = body.ok ? viajes.map((v) => v.email) : [];
    const cand = await intento(d, "FREETOUR", () => d.freetourCandidatas({ telefono: q.telefono, folio: q.folio, correos }), [] as FilaFreetour[]);
    const desde = new Date(d.ahora.getTime() - 30 * 86_400_000).toISOString().slice(0, 10);
    ft = freetourDelTitular(cand, { ...q, correosVerificados: correos })
      .filter((f) => !f.eventDate || f.eventDate.slice(0, 10) >= desde).slice(0, 10).map((f) => resumenFreetour(f, d.siteUrl));
  }
  if (!body.ok) {
    if (!ft.length) return body;
    return { ok: true, via: q.folio && q.correo && ft.some((f) => f.folio.toUpperCase() === q.folio!.trim().toUpperCase()) ? "folio_y_correo" : "telefono", reservas: [], reservasFreetour: ft };
  }
  return { ...body, reservas: nuevas, ...(ft.length && { reservasFreetour: ft }) };
}

type D1 = { prepare(q: string): { bind(...v: unknown[]): { all<T>(): Promise<{ results?: T[] }> } } };
const enLotes = async <T,>(db: D1, sql: (n: string) => string, ids: string[], extra: unknown[] = []): Promise<T[]> => {
  const out: T[] = [];
  for (let i = 0; i < ids.length; i += 90) {
    const lote = ids.slice(i, i + 90);
    out.push(...((await db.prepare(sql(lote.map(() => "?").join(", "))).bind(...lote, ...extra).all<T>()).results ?? []));
  }
  return out;
};

/** Dependencias reales (D1). */
export async function clienteExtraDeps(env: Record<string, string | undefined>): Promise<DepsClienteExtra> {
  const [{ getD1 }, { solicitudesDeFolio }, { diagnosticoConfigReserva }, { freetourPromoFlags }, { meetingPointText }] = await Promise.all([
    import("@/lib/prisma"), import("@/reservas-proveedor/deps"), import("@/reservas-proveedor/lib/config"), import("@/freetour/lib/promo-policy"), import("@/notifications/lib/booking-email"),
  ]);
  const db = getD1() as unknown as D1;
  return {
    ahora: new Date(), siteUrl: env.SITE_URL ?? "https://travelpuzzle.com.mx", freetour: freetourPromoFlags(env).chatbot, log: console.error,
    viajes: (refs) => enLotes<ViajeTitular>(db, (n) => `SELECT "id","ref","tripId","tripTitle","date","time","status","email","phone" FROM "TripRequest" WHERE "ref" IN (${n})`, refs),
    solicitudes: (ref) => solicitudesDeFolio(ref),
    reservasApi: async (ids) => {
      const filas = await enLotes<{ requestId: string; provider: string; status: string; delivery: string | null }>(db, (n) => `SELECT "requestId","provider","status","delivery" FROM "OctoBooking" WHERE "requestId" IN (${n}) ORDER BY "createdAt" ASC`, ids);
      return new Map(filas.map((f) => [f.requestId, f]));
    },
    tours: async (ids) => new Map((await enLotes<{ id: string; availabilityRules: unknown; cancellationPolicy: unknown; providerId: unknown; externalId: unknown }>(db, (n) => `SELECT "id","availabilityRules","cancellationPolicy","providerId","externalId" FROM "Tour" WHERE "id" IN (${n})`, ids)).map((t) => [t.id, t])),
    zonas: (tripIds) => zonasDeViajes(db, tripIds),
    terminos: async (tripIds) => {
      const filas = await enLotes<Record<string, unknown> & { tripId: string }>(db, (n) => `SELECT p.*, t."id" AS "tripId" FROM "Proveedor" p JOIN "Trip" t ON t."agencyId" = p."agencyId" WHERE t."id" IN (${n}) AND p."agencyId" IS NOT NULL`, tripIds);
      const out = new Map<string, TerminosProveedor>();
      for (const f of filas) { const t = diagnosticoConfigReserva(f).terminos; if (t) out.set(f.tripId, t); }
      return out;
    },
    freetourCandidatas: async (q) => {
      const ult4 = (q.telefono ?? "").replace(/\D/g, "").slice(-4);
      const propias = [q.correos.length ? `LOWER(b."email") IN (${q.correos.map(() => "?").join(", ")})` : "", q.folio ? `UPPER(b."refNumber") = ?` : ""].filter(Boolean);
      const conds = [...propias, ult4.length === 4 ? `b."phone" LIKE ?` : ""].filter(Boolean);
      if (!conds.length) return [];
      const fuertes = [...q.correos.map((c) => c.trim().toLowerCase()), ...(q.folio ? [q.folio.trim().toUpperCase()] : [])];
      const vals = [...fuertes, ...(ult4.length === 4 ? [`%${ult4}`] : []), ...fuertes];
      const r = await db.prepare(`SELECT b."refNumber", b."email", b."phone", b."eventDate", b."adults", b."children", b."status", b."manageToken", b."paymentStatus", tt."title", t."meetingPoint"
        FROM "FreetourBooking" b LEFT JOIN "Tour" t ON t."externalId" = b."tourExternalId" AND t."providerId" = 'freetour' LEFT JOIN "TourTranslation" tt ON tt."tourId" = t."id" AND tt."language" = 'es'
        WHERE ${conds.join(" OR ")} ORDER BY ${propias.length ? `(${propias.join(" OR ")}) DESC, ` : ""}b."createdAt" DESC LIMIT 200` /* REQ-12267: coincidencias por teléfono no desplazan correo o folio */).bind(...vals).all<Omit<FilaFreetour, "puntoDeEncuentro"> & { meetingPoint: unknown }>();
      return (r.results ?? []).map(({ meetingPoint, ...f }) => {
        let mp: unknown = meetingPoint; if (typeof mp === "string") { try { mp = JSON.parse(mp); } catch { mp = null; } }
        return { ...f, puntoDeEncuentro: meetingPointText(mp, "es") };
      });
    },
  };
}

