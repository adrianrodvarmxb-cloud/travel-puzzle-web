/**
 * REQ-11701 · I/O: "CarritoAutorizacion" y "CarritoCargo" en D1 (migración 0059). Recibe la base por parámetro. Cada
 * escritura es un UPDATE condicionado: un aviso repetido o dos procesos a la vez no pisan lo que ya quedó registrado.
 */
import type { DbReservas } from "@/reservas-proveedor/repo";
import type { PiezasAutorizadas } from "./lib/ref-pieza";

export interface EstadoCargoGuardado { estado: string; intentos: number; correoEnviado: boolean; montoMxn: number; /** REQ-12537: la retención. */ paymentIntent?: string }
export interface AutorizacionLeida extends PiezasAutorizadas {
  folio: string; email: string; idioma: string; estado: string; customer: string; paymentMethod: string | null; ultimos4: string | null; autorizadaAt: string | null;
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
      for (const c of await db.all<{ itemId: string; estado: string; intentos: number; correoEnviadoAt: unknown; montoMxn: number; paymentIntent: string | null }>(`SELECT "itemId","estado","intentos","correoEnviadoAt","montoMxn","paymentIntent" FROM "CarritoCargo" WHERE "folio"=?`, folio))
        cargos[c.itemId] = { estado: c.estado, intentos: Number(c.intentos) || 0, correoEnviado: c.correoEnviadoAt != null, montoMxn: Number(c.montoMxn), ...(c.paymentIntent ? { paymentIntent: c.paymentIntent } : {}) };
      return {
        folio: String(r.folio), email: String(r.email), idioma: String(r.idioma ?? "es"), estado: r.tarjetaQuitadaAt != null ? "tarjeta_quitada" : String(r.estado), customer: String(r.stripeCustomerId),
        paymentMethod: (r.paymentMethod as string | null) ?? null, ultimos4: (r.ultimos4 as string | null) ?? null, autorizadaAt: iso(r.autorizadaAt),
        lineas: Array.isArray(j.lineas) ? j.lineas : [], servicios: j.servicios ?? {}, personas: j.personas, titular: j.titular, fichas: j.fichas, cargos,
      };
    },
    /**
     * Stripe verificó la tarjeta: crea un cargo por pieza y al final pasa a «autorizada» (solo si seguía «pendiente»). En ese
     * orden, si algo falla a la mitad el aviso repetido de Stripe lo completa; nunca queda autorizado un viaje sin sus cargos.
     */
    async autorizar(folio: string, t: { paymentMethod: string; ultimos4: string }, at: Date, cargos: { itemId: string; montoMxn: number; paymentIntent?: string; quitada?: boolean }[]): Promise<boolean> {
      for (const c of cargos) await db.run(`INSERT OR IGNORE INTO "CarritoCargo" ("folio","itemId","estado","montoMxn","paymentIntent","updatedAt") VALUES (?,?,?,?,?,?)`, folio, c.itemId, c.quitada ? "quitada" : "pendiente", c.montoMxn, c.paymentIntent ?? null, at.toISOString());
      return (await db.run(`UPDATE "CarritoAutorizacion" SET "estado"='autorizada', "paymentMethod"=?, "ultimos4"=?, "autorizadaAt"=? WHERE "folio"=? AND "estado"='pendiente'`, t.paymentMethod, t.ultimos4, at.toISOString(), folio)) > 0;
    },
    /** El correo de aviso ya salió (condición 3). Solo en un cargo pendiente y sin intento. */
    async marcarCorreo(folio: string, itemId: string, at: Date): Promise<boolean> {
      return (await db.run(`UPDATE "CarritoCargo" SET "correoEnviadoAt"=COALESCE("correoEnviadoAt", ?), "updatedAt"=? WHERE "folio"=? AND "itemId"=? AND "estado"='pendiente' AND "intentos"=0`, at.toISOString(), at.toISOString(), folio, itemId)) > 0;
    },
    /**
     * Aparta el único intento (condición 4) antes de llamar a Stripe: solo si la pieza sigue pendiente, con su correo ya
     * enviado, y la tarjeta sigue autorizada. Quien no la aparta no cobra: ni dos procesos a la vez ni una pieza recién quitada.
     */
    async apartar(folio: string, itemId: string, montoMxn: number, at: Date): Promise<boolean> {
      return (await db.run(`UPDATE "CarritoCargo" SET "estado"='cobrando', "intentos"=1, "montoMxn"=?, "updatedAt"=? WHERE "folio"=? AND "itemId"=? AND "estado"='pendiente' AND "intentos"=0 AND "correoEnviadoAt" IS NOT NULL
        AND EXISTS (SELECT 1 FROM "CarritoAutorizacion" a WHERE a."folio"="CarritoCargo"."folio" AND a."estado"='autorizada' AND a."tarjetaQuitadaAt" IS NULL)`, montoMxn, at.toISOString(), folio, itemId)) > 0;
    },
    /** El resultado del intento apartado; una sola vez. REQ-11809: al rechazarse, `correoEnviadoAt` vuelve a null: falta el correo con el enlace de 24 h. */
    async registrar(folio: string, itemId: string, r: { estado: "cobrado" | "rechazado"; paymentIntent?: string; at: Date }): Promise<boolean> {
      return (await db.run(`UPDATE "CarritoCargo" SET "correoEnviadoAt"=CASE WHEN ?='rechazado' THEN NULL ELSE "correoEnviadoAt" END, "estado"=?, "paymentIntent"=?, "cobradoAt"=?, "updatedAt"=? WHERE "folio"=? AND "itemId"=? AND "estado"='cobrando'`,
        r.estado, r.estado, r.paymentIntent ?? null, r.estado === "cobrado" ? r.at.toISOString() : null, r.at.toISOString(), folio, itemId)) > 0;
    },
    /** El correo con el enlace de pago ya salió; desde aquí corren sus 24 h. */
    // REQ-11809
    async marcarEnlace(folio: string, itemId: string, at: Date): Promise<boolean> {
      return (await db.run(`UPDATE "CarritoCargo" SET "correoEnviadoAt"=?, "updatedAt"=? WHERE "folio"=? AND "itemId"=? AND "estado"='rechazado'`, at.toISOString(), at.toISOString(), folio, itemId)) > 0;
    },
    /** El prestador no confirmó (dijo que no hay lugar o venció): la pieza queda sin cobro. */
    async noConfirmada(folio: string, itemId: string, at: Date): Promise<boolean> {
      return (await db.run(`UPDATE "CarritoCargo" SET "estado"='no_confirmada', "updatedAt"=? WHERE "folio"=? AND "itemId"=? AND "estado"='pendiente' AND "intentos"=0`, at.toISOString(), folio, itemId)) > 0;
    },
    /** Condición 7: el cliente quitó un servicio aún sin confirmar. */
    async quitarPieza(folio: string, itemId: string, at: Date): Promise<boolean> {
      return (await db.run(`UPDATE "CarritoCargo" SET "estado"='quitada', "updatedAt"=? WHERE "folio"=? AND "itemId"=? AND "estado"='pendiente' AND "intentos"=0`, at.toISOString(), folio, itemId)) > 0;
    },
    /** Condición 7: el cliente quitó su tarjeta. Nada sin confirmar se cobra desde este momento, aunque Stripe falle después. */
    async quitarTarjeta(folio: string, at: Date): Promise<string[]> {
      const quitada = await db.run(`UPDATE "CarritoAutorizacion" SET "tarjetaQuitadaAt"=? WHERE "folio"=? AND "estado"='autorizada' AND "tarjetaQuitadaAt" IS NULL`, at.toISOString(), folio);
      if (quitada === 0) return [];
      const piezas = await db.all<{ itemId: string }>(`SELECT "itemId" FROM "CarritoCargo" WHERE "folio"=? AND "estado"='pendiente' AND "intentos"=0`, folio);
      const quitadas: string[] = [];
      for (const p of piezas) if (await this.quitarPieza(folio, p.itemId, at)) quitadas.push(p.itemId);
      return quitadas;
    },
    /** Stripe ya desvinculó la tarjeta (condición 6): sin `paymentMethod` no queda nada que borrar. */
    async tarjetaBorrada(folio: string): Promise<void> {
      await db.run(`UPDATE "CarritoAutorizacion" SET "paymentMethod"=NULL WHERE "folio"=?`, folio);
    },
    /** Condición 6: el viaje terminó de cobrarse (o empieza hoy). Lo que seguía pendiente queda sin cobro. */
    async cerrar(folio: string, at: Date): Promise<string[]> {
      if ((await db.run(`UPDATE "CarritoAutorizacion" SET "estado"='cerrada' WHERE "folio"=? AND "estado"='autorizada'`, folio)) === 0) return [];
      const piezas = await db.all<{ itemId: string }>(`SELECT "itemId" FROM "CarritoCargo" WHERE "folio"=? AND "estado"='pendiente' AND "intentos"=0`, folio);
      const sinCobro: string[] = [];
      for (const p of piezas) if (await this.noConfirmada(folio, p.itemId, at)) sinCobro.push(p.itemId);
      return sinCobro;
    },
    /** El enlace de 24 h venció sin pago: la pieza se cancela sin cargo. */
    async noPagada(folio: string, itemId: string, at: Date): Promise<boolean> {
      return (await db.run(`UPDATE "CarritoCargo" SET "estado"='no_pagada', "updatedAt"=? WHERE "folio"=? AND "itemId"=? AND "estado"='rechazado'`, at.toISOString(), folio, itemId)) > 0;
    },
    /** Stripe nunca aclaró el cargo, o el enlace de pago no se pudo mandar (REQ-11809): lo revisa una persona y el barrido ya no lo toca. */
    async porRevisar(folio: string, itemId: string, at: Date, desde: "cobrando" | "rechazado" = "cobrando"): Promise<boolean> {
      return (await db.run(`UPDATE "CarritoCargo" SET "estado"='revisar', "updatedAt"=? WHERE "folio"=? AND "itemId"=? AND "estado"=?`, at.toISOString(), folio, itemId, desde)) > 0;
    },
    /** Cargos en un estado sin cambios desde antes de `hasta`. */
    async quietos(estado: "cobrando" | "rechazado", hasta: Date): Promise<{ folio: string; itemId: string; desde: string; correoEnviado: boolean }[]> {
      return (await db.all<{ folio: string; itemId: string; updatedAt: unknown; correoEnviadoAt: unknown }>(`SELECT "folio","itemId","updatedAt","correoEnviadoAt" FROM "CarritoCargo" WHERE "estado"=? ORDER BY "updatedAt" LIMIT 50`, estado))
        .map((c) => ({ folio: c.folio, itemId: c.itemId, desde: iso(c.updatedAt) ?? "", correoEnviado: c.correoEnviadoAt != null })).filter((c) => c.desde !== "" && c.desde <= hasta.toISOString());
    },
    /** Viajes con tarjeta todavía en Stripe. */
    async conTarjeta(): Promise<string[]> {
      return (await db.all<{ folio: string }>(`SELECT "folio" FROM "CarritoAutorizacion" WHERE "paymentMethod" IS NOT NULL ORDER BY "createdAt" LIMIT 200`)).map((r) => r.folio);
    },
    /** Folios autorizados de un carrito, para no volver a ofrecer lo que ya se autorizó. */
    async deCarrito(cartId: string): Promise<string[]> {
      return (await db.all<{ folio: string }>(`SELECT "folio" FROM "CarritoAutorizacion" WHERE "cartId"=? AND "estado" IN ('autorizada','cerrada')`, cartId)).map((r) => r.folio);
    },
    /** Piezas del carrito que ya están vivas en un viaje autorizado (`salvo` = el que se está registrando): no se autorizan ni se piden dos veces. */
    async vivasDelCarrito(cartId: string, salvo = ""): Promise<string[]> {
      return (await db.all<{ itemId: string }>(`SELECT DISTINCT c."itemId" AS "itemId" FROM "CarritoAutorizacion" a JOIN "CarritoCargo" c ON c."folio"=a."folio" WHERE a."cartId"=? AND a."folio"<>? AND a."estado"<>'pendiente' AND c."estado" IN ('pendiente','cobrando','cobrado','rechazado','revisar')`, cartId, salvo)).map((r) => r.itemId);
    },
    /** Viajes de una cuenta con tarjeta por usar, para Mi cuenta. */
    async deUsuario(userId: string): Promise<string[]> {
      return (await db.all<{ folio: string }>(`SELECT "folio" FROM "CarritoAutorizacion" WHERE "userId"=? AND "estado"='autorizada' AND "paymentMethod" IS NOT NULL ORDER BY "createdAt" DESC LIMIT 20`, userId)).map((r) => r.folio);
    },
    /** El cliente pagó con su clic el enlace de 24 h de un cargo que su banco había rechazado (aunque el aviso llegue tras vencer). */
    async pagadaPorEnlace(folio: string, itemId: string, paymentIntent: string | null, at: Date): Promise<boolean> {
      return (await db.run(`UPDATE "CarritoCargo" SET "estado"='cobrado', "paymentIntent"=?, "cobradoAt"=?, "updatedAt"=? WHERE "folio"=? AND "itemId"=? AND "estado" IN ('rechazado','no_pagada')`, paymentIntent, at.toISOString(), at.toISOString(), folio, itemId)) > 0;
    },
  };
}
export type CargoRepo = ReturnType<typeof createCargoRepo>;
