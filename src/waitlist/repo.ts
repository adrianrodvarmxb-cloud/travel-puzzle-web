import type { SupportedLanguage } from "@/types"; // REQ-11673
// I/O · REQ-11408 (REQ-11165, PR 3 de 4): la tabla WaitlistEntry (migración 0044). Recibe la base por parámetro (DIP).
import type { WaitlistEntry, WaitlistStatus } from "./lib/queue";

export interface DbWaitlist {
  all<T>(sql: string, ...params: unknown[]): Promise<T[]>;
  run(sql: string, ...params: unknown[]): Promise<number>;
}

export interface NewEntry {
  id: string; proveedor: "freetour" | "octo" | "tangol" | "propio"; producto: string; fecha: string; hora: string | null; titulo: string;
  idioma: SupportedLanguage; adultos: number; menores: number; nombre: string; email: string | null; whatsapp: string | null;
  extra: Record<string, unknown>; now: string;
}

/** Fila completa para la ronda y los avisos. */
export interface EntryRow {
  id: string; proveedor: string; producto: string; fecha: string; hora: string | null; titulo: string; idioma: SupportedLanguage;
  adultos: number; menores: number; nombre: string; email: string | null; whatsapp: string | null; estado: WaitlistStatus;
  expiresAt: string | null; ofertas: number; extra: Record<string, unknown>; createdAt: string;
}

type Cruda = Omit<EntryRow, "extra"> & { extra: string };
const fila = (r: Cruda): EntryRow => {
  let extra: Record<string, unknown> = {};
  try { extra = JSON.parse(r.extra || "{}"); } catch { /* fila mala: extra vacío */ }
  return { ...r, adultos: Number(r.adultos), menores: Number(r.menores), ofertas: Number(r.ofertas) || 0, extra };
};

/** Para las reglas puras de `queue.ts`. */
export const toQueueEntry = (r: EntryRow): WaitlistEntry => ({
  id: r.id, createdAt: r.createdAt, people: r.adultos + r.menores, status: r.estado, expiresAt: r.expiresAt, email: r.email, whatsapp: r.whatsapp,
});

const COLS = `"id","proveedor","producto","fecha","hora","titulo","idioma","adultos","menores","nombre","email","whatsapp","estado","expiresAt","ofertas","extra","createdAt"`;

export function createWaitlistRepo(db: DbWaitlist) {
  return {
    /** Inserta; devuelve false si ese correo ya espera en esa fecha (índice único). */
    // REQ-11408
    async insert(e: NewEntry): Promise<"created" | "duplicate"> {
      const ya = await db.all<{ id: string }>(
        `SELECT "id" FROM "WaitlistEntry" WHERE "proveedor"=? AND "producto"=? AND "fecha"=? AND COALESCE("hora",'')=? AND lower("email")=lower(?) AND "estado" IN ('waiting','offered') LIMIT 1`,
        e.proveedor, e.producto, e.fecha, e.hora ?? "", e.email ?? "");
      if (e.email && ya.length) {
        // REQ-12490: cualquiera puede anotar un correo ajeno; el grupo más chico manda, así un 20+20 falso no lo deja sin aviso.
        await db.run(`UPDATE "WaitlistEntry" SET "adultos"=?,"menores"=?,"nombre"=?,"whatsapp"=?,"updatedAt"=? WHERE "id"=? AND "adultos"+"menores">?`,
          e.adultos, e.menores, e.nombre, e.whatsapp, e.now, ya[0].id, e.adultos + e.menores);
        return "duplicate";
      }
      await db.run(
        `INSERT INTO "WaitlistEntry" ("id","proveedor","producto","fecha","hora","titulo","idioma","adultos","menores","nombre","email","whatsapp","extra","createdAt","updatedAt")
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        e.id, e.proveedor, e.producto, e.fecha, e.hora, e.titulo, e.idioma, e.adultos, e.menores, e.nombre, e.email, e.whatsapp,
        JSON.stringify(e.extra), e.now, e.now);
      return "created";
    },

    /** Fechas con gente esperando u ofertas abiertas que aún no pasan (la ronda las revisa). */
    async openGroups(proveedor: string, desde: string): Promise<{ producto: string; fecha: string; hora: string | null }[]> {
      return db.all(`SELECT DISTINCT "producto","fecha","hora" FROM "WaitlistEntry" WHERE "proveedor"=? AND "estado" IN ('waiting','offered') AND "fecha">=? ORDER BY RANDOM() LIMIT 200`, proveedor, desde);
    },

    async group(proveedor: string, producto: string, fecha: string, hora: string | null): Promise<EntryRow[]> {
      const r = await db.all<Cruda>(`SELECT ${COLS} FROM "WaitlistEntry" WHERE "proveedor"=? AND "producto"=? AND "fecha"=? AND COALESCE("hora",'')=? AND "estado" IN ('waiting','offered') ORDER BY "createdAt","id"`,
        proveedor, producto, fecha, hora ?? "");
      return r.map(fila);
    },

    /** Vence ofertas y esperas de fechas que ya pasaron. */
    async closePast(hasta: string, now: string): Promise<number> {
      return db.run(`UPDATE "WaitlistEntry" SET "estado"='expired', "tokenHash"=NULL, "updatedAt"=? WHERE "estado" IN ('waiting','offered') AND "fecha"<?`, now, hasta);
    },

    /** Cambio de estado de la ronda; la oferta guarda el hash de su enlace. Condicional: solo si sigue en el estado esperado. */
    async setStatus(id: string, from: WaitlistStatus, to: WaitlistStatus, expiresAt: string | null, tokenHash: string | null, now: string): Promise<boolean> {
      const ofertas = to === "offered" ? `, "ofertas"="ofertas"+1` : "";
      return (await db.run(`UPDATE "WaitlistEntry" SET "estado"=?, "expiresAt"=?, "tokenHash"=?${ofertas}, "updatedAt"=? WHERE "id"=? AND "estado"=?`,
        to, expiresAt, tokenHash, now, id, from)) > 0;
    },

    async logAviso(id: string, aviso: { canal: string; resultado: string; at: string }): Promise<void> {
      await db.run(`UPDATE "WaitlistEntry" SET "avisos"=json_insert("avisos",'$[#]',json(?)) WHERE "id"=?`, JSON.stringify(aviso), id);
    },

    /** «Ya no me interesa» desde el enlace de la oferta: libera el lugar para el siguiente en la próxima ronda. */
    async cancel(id: string, now: string): Promise<boolean> {
      return (await db.run(`UPDATE "WaitlistEntry" SET "estado"='cancelled', "tokenHash"=NULL, "updatedAt"=? WHERE "id"=? AND "estado" IN ('waiting','offered')`, now, id)) > 0;
    },

    async byToken(tokenHash: string): Promise<EntryRow | null> {
      const r = await db.all<Cruda>(`SELECT ${COLS} FROM "WaitlistEntry" WHERE "tokenHash"=? LIMIT 1`, tokenHash);
      return r[0] ? fila(r[0]) : null;
    },
  };
}
export type WaitlistRepo = ReturnType<typeof createWaitlistRepo>;
