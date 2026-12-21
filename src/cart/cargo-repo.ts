/**
 * REQ-11701 · I/O: "CarritoAutorizacion" y "CarritoCargo" en D1 (migración 0059). Recibe la base por parámetro. Cada
 * escritura es un UPDATE condicionado: un aviso repetido o dos procesos a la vez no pisan lo que ya quedó registrado.
 */
import type { DbReservas } from "@/reservas-proveedor/repo";
import type { PiezasAutorizadas } from "./lib/ref-pieza";

export interface EstadoCargoGuardado { estado: string; intentos: number; correoEnviado: boolean }
export interface AutorizacionLeida extends PiezasAutorizadas {
  folio: string; email: string; estado: string; customer: string; paymentMethod: string | null; ultimos4: string | null; autorizadaAt: string | null;
  cargos: Record<string, EstadoCargoGuardado>;
}

const iso = (v: unknown): string | null => {
  const t = typeof v === "number" ? v : Date.parse(String(v ?? ""));
  return Number.isFinite(t) ? new Date(t).toISOString() : null;
};

// REQ-11701
export function createCargoRepo(db: DbReservas) {
  return {
    /** La autorización con sus piezas y el estado de cada cargo. Con la tarjeta quitada, el estado ya no es «autorizada». */
    async leer(folio: string): Promise<AutorizacionLeida | null> {
      const r = (await db.all<Record<string, unknown>>(`SELECT * FROM "CarritoAutorizacion" WHERE "folio"=? LIMIT 1`, folio))[0];
      if (!r) return null;
      let j: Partial<PiezasAutorizadas> = {};
      try { j = JSON.parse(String(r.lineas)); } catch { /* fila mala: sin piezas, no se pide ni se cobra nada */ }
      const cargos: Record<string, EstadoCargoGuardado> = {};
      for (const c of await db.all<{ itemId: string; estado: string; intentos: number; correoEnviadoAt: unknown }>(`SELECT "itemId","estado","intentos","correoEnviadoAt" FROM "CarritoCargo" WHERE "folio"=?`, folio))
        cargos[c.itemId] = { estado: c.estado, intentos: Number(c.intentos) || 0, correoEnviado: c.correoEnviadoAt != null };
      return {
        folio: String(r.folio), email: String(r.email), estado: r.tarjetaQuitadaAt != null ? "tarjeta_quitada" : String(r.estado), customer: String(r.stripeCustomerId),
        paymentMethod: (r.paymentMethod as string | null) ?? null, ultimos4: (r.ultimos4 as string | null) ?? null, autorizadaAt: iso(r.autorizadaAt),
        lineas: Array.isArray(j.lineas) ? j.lineas : [], servicios: j.servicios ?? {}, personas: j.personas, cargos,
      };
    },
    /** El correo de aviso ya salió (condición 3). Solo en un cargo pendiente y sin intento. */
    async marcarCorreo(folio: string, itemId: string, at: Date): Promise<boolean> {
      return (await db.run(`UPDATE "CarritoCargo" SET "correoEnviadoAt"=COALESCE("correoEnviadoAt", ?), "updatedAt"=? WHERE "folio"=? AND "itemId"=? AND "estado"='pendiente' AND "intentos"=0`, at.toISOString(), at.toISOString(), folio, itemId)) > 0;
    },
    /** El único intento (condición 4): solo si seguía pendiente y sin intento. */
    async registrar(folio: string, itemId: string, r: { estado: "cobrado" | "rechazado"; paymentIntent?: string; at: Date }): Promise<boolean> {
      return (await db.run(`UPDATE "CarritoCargo" SET "estado"=?, "intentos"=1, "paymentIntent"=?, "cobradoAt"=?, "updatedAt"=? WHERE "folio"=? AND "itemId"=? AND "estado"='pendiente' AND "intentos"=0`,
        r.estado, r.paymentIntent ?? null, r.estado === "cobrado" ? r.at.toISOString() : null, r.at.toISOString(), folio, itemId)) > 0;
    },
    /** El prestador no confirmó (dijo que no hay lugar o venció): la pieza queda sin cobro. */
    async noConfirmada(folio: string, itemId: string, at: Date): Promise<boolean> {
      return (await db.run(`UPDATE "CarritoCargo" SET "estado"='no_confirmada', "updatedAt"=? WHERE "folio"=? AND "itemId"=? AND "estado"='pendiente' AND "intentos"=0`, at.toISOString(), folio, itemId)) > 0;
    },
    /** El cliente pagó con su clic el enlace de 24 h de un cargo que su banco había rechazado. */
    async pagadaPorEnlace(folio: string, itemId: string, paymentIntent: string | null, at: Date): Promise<boolean> {
      return (await db.run(`UPDATE "CarritoCargo" SET "estado"='cobrado', "paymentIntent"=?, "cobradoAt"=?, "updatedAt"=? WHERE "folio"=? AND "itemId"=? AND "estado"='rechazado'`, paymentIntent, at.toISOString(), at.toISOString(), folio, itemId)) > 0;
    },
  };
}
export type CargoRepo = ReturnType<typeof createCargoRepo>;
