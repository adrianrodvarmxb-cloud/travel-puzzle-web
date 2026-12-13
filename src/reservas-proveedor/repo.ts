// I/O · REQ-11263…11267 (plan REQ-11153, PR 3): ReservaSolicitud y la config de reserva del proveedor en D1 (migración 0041).
// Recibe la base por parámetro. `run` devuelve las filas tocadas: el «un solo uso» del enlace es un UPDATE condicional.
import type { EstadoSolicitud, Pedido } from "./lib/estado";
import type { ViajeSolicitado } from "./lib/viaje";
import { leerConfigReserva } from "./lib/config";

export interface DbReservas {
  all<T>(sql: string, ...params: unknown[]): Promise<T[]>;
  run(sql: string, ...params: unknown[]): Promise<number>;
}

/** Lo que se guarda en "detalle" (JSON, sin montos). */
export interface Detalle extends Pedido {
  viaje: string; proveedor: string; idioma: "es" | "en"; zonaHoraria: string; para: string[]; cc: string[]; contacto: string;
  /** REQ-11290: el saludo y el trato con que salió la solicitud; los recordatorios usan los mismos. */
  saludo?: string | null; trato?: "tu" | "usted";
  borradorId?: string | null; motivos?: string[]; nota?: string; respondidoAt?: string;
  /** REQ-11318: el proveedor dijo por correo que no hay lugar; queda en revisión (no libera solo). */
  rechazoPorCorreo?: boolean;
  /** REQ-11348: el viajero canceló por Mila (ISO): el enlace ya no confirma nada. */
  canceladaPorCliente?: string;
  /** REQ-11349: esta solicitud quedó sin efecto porque el viajero pidió otra fecha (ISO del pedido). */
  reemplazadaPorCambio?: string;
  /**
   * REQ-11349: esta solicitud pide un CAMBIO de fecha de una reserva existente: la fecha del TripRequest no se toca hasta
   * que el proveedor confirme; si no hay lugar o vence, se conserva la original y no se mueve dinero.
   */
  cambioDeFecha?: { desde: string; desdeHora?: string | null; endDate?: string | null; pedidoAt: string };
}

export interface Solicitud {
  id: string; ref: string; proveedorId: string; estado: EstadoSolicitud; messageId: string | null; tokenHash: string | null;
  enviadaAt: string | null; corteAt: string | null; recordatorios: number; confirmacionProveedor: string | null; confirmadoPor: string | null;
  detalle: Detalle; createdAt: string; updatedAt: string;
}

type Cruda = Omit<Solicitud, "detalle"> & { detalle: string };
const fila = (r: Cruda): Solicitud => {
  let detalle = {} as Detalle;
  try { detalle = JSON.parse(r.detalle || "{}"); } catch { /* fila mala: detalle vacío */ }
  return { ...r, recordatorios: Number(r.recordatorios) || 0, detalle };
};

/** REQ-11319: datos del viajero para avisarle (nunca van al proveedor). */
export interface Cliente { email: string; telefono: string; nombre: string; idioma: "es" | "en"; slug: string | null; destino: string | null }

export const ABIERTAS: EstadoSolicitud[] = ["pendiente_aprobacion", "enviada", "recordada", "revision"];

export function createReservasRepo(db: DbReservas) {
  return {
    /** REQ-11263: la solicitud del cliente, cuándo se retuvo y la fila del proveedor de su viaje (Trip.agencyId → Proveedor.agencyId). */
    async viajeYProveedor(ref: string): Promise<{ viaje: ViajeSolicitado; proveedor: Record<string, unknown> | null } | null> {
      const r = (await db.all<ViajeSolicitado & { tripId: string }>(
        `SELECT "ref","tripId","tripTitle","optionName","date","endDate","time","adults","children","infants","firstName","lastName","hotel" FROM "TripRequest" WHERE "ref"=? LIMIT 1`, ref))[0];
      if (!r) return null;
      const p = (await db.all<Record<string, unknown>>(
        `SELECT p.* FROM "Proveedor" p JOIN "Trip" t ON t."agencyId" = p."agencyId" WHERE t."id"=? AND p."agencyId" IS NOT NULL LIMIT 1`, r.tripId))[0] ?? null;
      return { viaje: r, proveedor: p };
    },
    // REQ-11263: idempotencia (Stripe puede repetir el aviso).
    async abiertaDe(ref: string, proveedorId: string): Promise<Solicitud | null> {
      return (await db.all<Cruda>(`SELECT * FROM "ReservaSolicitud" WHERE "ref"=? AND "proveedorId"=? AND "estado" IN (${ABIERTAS.map(() => "?").join(",")}) LIMIT 1`, ref, proveedorId, ...ABIERTAS)).map(fila)[0] ?? null;
    },
    async crear(s: Omit<Solicitud, "updatedAt">): Promise<void> {
      await db.run(`INSERT INTO "ReservaSolicitud" ("id","ref","proveedorId","estado","messageId","tokenHash","enviadaAt","corteAt","recordatorios","confirmacionProveedor","confirmadoPor","detalle","createdAt","updatedAt") VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        s.id, s.ref, s.proveedorId, s.estado, s.messageId, s.tokenHash, s.enviadaAt, s.corteAt, s.recordatorios, s.confirmacionProveedor, s.confirmadoPor, JSON.stringify(s.detalle), s.createdAt, s.createdAt);
    },
    // REQ-11264: por folio del enlace (TP-<ref> o la ref misma); la más reciente.
    async porFolio(folio: string): Promise<Solicitud | null> {
      const f = folio.trim().toUpperCase();
      const refs = [f, f.startsWith("TP-") ? f.slice(3) : f];
      return (await db.all<Cruda>(`SELECT * FROM "ReservaSolicitud" WHERE UPPER("ref") IN (?,?) ORDER BY "createdAt" DESC LIMIT 1`, ...refs)).map(fila)[0] ?? null;
    },
    async porEstado(estados: EstadoSolicitud[], limite = 200): Promise<Solicitud[]> {
      return (await db.all<Cruda>(`SELECT * FROM "ReservaSolicitud" WHERE "estado" IN (${estados.map(() => "?").join(",")}) ORDER BY "createdAt" LIMIT ?`, ...estados, limite)).map(fila);
    },
    /**
     * REQ-11264: aplica la respuesta del enlace solo si el enlace sigue vigente (mismo tokenHash) y borra el hash:
     * un solo uso. Devuelve false si otro clic ganó.
     */
    async usarEnlace(id: string, tokenHash: string, c: { estado: EstadoSolicitud; confirmacionProveedor: string | null; confirmadoPor: string | null; detalle: Detalle }, ahora: string): Promise<boolean> {
      return (await db.run(`UPDATE "ReservaSolicitud" SET "estado"=?, "confirmacionProveedor"=?, "confirmadoPor"=?, "detalle"=?, "tokenHash"=NULL, "updatedAt"=? WHERE "id"=? AND "tokenHash"=?`,
        c.estado, c.confirmacionProveedor, c.confirmadoPor, JSON.stringify(c.detalle), ahora, id, tokenHash)) > 0;
    },
    /** Cambio de estado condicional (desde el estado leído): un cron o correo repetido no pisa una respuesta nueva. */
    async cambiar(id: string, desde: EstadoSolicitud, c: Partial<Pick<Solicitud, "estado" | "messageId" | "enviadaAt" | "recordatorios" | "detalle">> & { invalidarEnlace?: boolean }, ahora: string): Promise<boolean> {
      const sets: string[] = []; const vals: unknown[] = [];
      for (const k of ["estado", "messageId", "enviadaAt", "recordatorios"] as const) if (c[k] !== undefined) { sets.push(`"${k}"=?`); vals.push(c[k]); }
      if (c.detalle) { sets.push(`"detalle"=?`); vals.push(JSON.stringify(c.detalle)); }
      if (c.invalidarEnlace) sets.push(`"tokenHash"=NULL`);
      sets.push(`"updatedAt"=?`); vals.push(ahora);
      return (await db.run(`UPDATE "ReservaSolicitud" SET ${sets.join(", ")} WHERE "id"=? AND "estado"=?`, ...vals, id, desde)) > 0;
    },
    /** REQ-11317, REQ-11318: ¿el proveedor tiene cobro automático? Solo con config válida (sin fuente o mala → no). */
    async cobroAuto(proveedorId: string): Promise<boolean> {
      const p = (await db.all<Record<string, unknown>>(`SELECT * FROM "Proveedor" WHERE "id"=? LIMIT 1`, proveedorId))[0];
      return leerConfigReserva(p ? { ...p, proveedorId: p.id } : null)?.cobroAuto === true;
    },
    /** REQ-11319: a quién y cómo se le avisa al viajero (Mila por WhatsApp o correo de respaldo). */
    async cliente(ref: string): Promise<Cliente | null> {
      const r = (await db.all<{ email: string; phone: string; firstName: string; language: string | null; slug: string | null; cities: string | null }>(
        `SELECT r."email", r."phone", r."firstName", r."language", t."slug", t."cities" FROM "TripRequest" r LEFT JOIN "Trip" t ON t."id" = r."tripId" WHERE r."ref"=? LIMIT 1`, ref))[0];
      if (!r) return null;
      let destino: string | null = null;
      try { const c = JSON.parse(r.cities ?? "[]"); destino = Array.isArray(c) && typeof c[0] === "string" ? c[0] : null; } catch { /* sin ciudades */ }
      return { email: r.email ?? "", telefono: r.phone ?? "", nombre: r.firstName ?? "", idioma: r.language === "en" ? "en" : "es", slug: r.slug ?? null, destino };
    },
    /** REQ-11348, REQ-11353: todas las solicitudes de un folio, la más reciente primero. */
    async todasDe(ref: string): Promise<Solicitud[]> {
      const f = ref.trim().toUpperCase().replace(/^TP-/, "");
      return (await db.all<Cruda>(`SELECT * FROM "ReservaSolicitud" WHERE UPPER("ref")=? ORDER BY "createdAt" DESC LIMIT 20`, f)).map(fila);
    },
    /** REQ-11348: estado del TripRequest ('closed' = el viajero canceló); null si no existe. */
    async estadoViaje(ref: string): Promise<string | null> {
      return (await db.all<{ status: string }>(`SELECT "status" FROM "TripRequest" WHERE "ref"=? LIMIT 1`, ref))[0]?.status ?? null;
    },
    /** REQ-11349: el proveedor confirmó el cambio de fecha: ahora sí se graba en el TripRequest (solo si sigue abierto). */
    async aplicarCambioFecha(ref: string, c: { fecha: string; hora: string | null; endDate: string | null; nota: string }, ahora: string): Promise<boolean> {
      return (await db.run(`UPDATE "TripRequest" SET "date"=?, "time"=COALESCE(?, "time"), "endDate"=COALESCE(?, "endDate"), "notes"=TRIM(COALESCE("notes", '') || char(10) || ?) WHERE "ref"=? AND "status"<>'closed'`,
        c.fecha, c.hora, c.endDate, `[${ahora.slice(0, 16)}Z] ${c.nota}`, ref)) > 0;
    },
    // REQ-11267: gate B: cuenta las solicitudes que salieron con el «sí» del PO.
    async sumarAprobada(proveedorId: string, ahora: string): Promise<void> {
      await db.run(`UPDATE "Proveedor" SET "aprobadasPrevias"="aprobadasPrevias"+1, "updatedAt"=? WHERE "id"=?`, ahora, proveedorId);
    },
  };
}
export type ReservasRepo = ReturnType<typeof createReservasRepo>;
