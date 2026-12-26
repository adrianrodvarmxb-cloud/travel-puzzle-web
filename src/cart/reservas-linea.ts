/**
 * REQ-12398 · En qué va cada pieza del carrito: lo que el cliente ya pidió desde su ficha o la reserva de Tangol, y lo que
 * autorizó en el propio carrito. Todo llega por parámetro.
 */
import type { ServerCartLine } from "./lib/server-store";
import type { CartLang } from "./lib/copy";
import type { EstadoLinea } from "./lib/pasos";
import type { ViajeVista } from "./gestionar-viaje";
import { idDeLinea } from "./autorizar";
import { pagoCopy } from "./lib/pago-copy";
import { confirmarAntesDeIso, fechaCliente } from "@/reservas-proveedor/lib/plazo-cliente";

/** Una solicitud del cliente: su último pago y su reserva con el proveedor (si se reserva por API). */
export interface SolicitudDeLinea { ref: string; tripCode: string; date: string; pago: string | null; pagoAt: string | null; proveedor: string | null }

/** «jueves 31 de diciembre», sin coma, para ir dentro de la frase. */
export const plazoEnFrase = (iso: string | null, lang: CartLang): string | null => {
  const f = fechaCliente(iso, lang);
  return f && (lang === "es" ? f.replace(",", "") : f);
};

const esDe = (s: SolicitudDeLinea, l: ServerCartLine) => {
  const code = s.tripCode.toLowerCase();
  return s.date === l.date && (code === l.ref || !!l.ficha?.path.endsWith(`/${code}`)); // Tangol guarda el slug; la línea, su id
};

function estadoDe(s: SolicitudDeLinea, l: ServerCartLine): EstadoLinea["estado"] | null {
  if (s.proveedor === "CONFIRMED") return "reservado";
  if (s.proveedor === "CANCELLED") return null;
  if (s.pago === "held") return "confirmando";
  if (s.pago !== "paid") return null; // sin tarjeta, vencida, liberada o devuelta: se puede volver a elegir
  return s.proveedor || l.provider === "tangol" ? "confirmando" : "reservado"; // por API, pagada sin número del proveedor aún no es reserva
}

// REQ-12398
export async function estadosDeSolicitudes(
  lines: readonly ServerCartLine[], email: string | null, lang: CartLang,
  d: { solicitudes(email: string, fechas: string[]): Promise<SolicitudDeLinea[]>; corte(ref: string): Promise<string | null> },
): Promise<Record<string, EstadoLinea>> {
  const mias = lines.filter((l) => !l.evento), e = email?.trim().toLowerCase();
  if (!e || mias.length === 0) return {};
  const filas = await d.solicitudes(e, [...new Set(mias.map((l) => l.date))]);
  const out: Record<string, EstadoLinea> = {};
  for (const l of mias) {
    const de = filas.filter((s) => esDe(s, l)).map((s) => ({ s, estado: estadoDe(s, l) }));
    const x = de.find((y) => y.estado === "reservado") ?? de.find((y) => y.estado);
    if (!x?.estado) continue;
    const plazo = x.estado === "confirmando" && x.s.pago === "held"
      ? plazoEnFrase(confirmarAntesDeIso({ corteAt: await d.corte(x.s.ref).catch(() => null), heldAt: x.s.pagoAt }), lang) : null;
    out[idDeLinea(l)] = { estado: x.estado, href: `/mi-cuenta/reservas#${x.s.ref}`, plazo };
  }
  return out;
}

/** Lo autorizado en el carrito. Lo quitado o sin confirmar vuelve a quedar por elegir. */
// REQ-12398
export function estadosAutorizadas(viajes: readonly (ViajeVista & { t: string })[], lang: CartLang): Record<string, EstadoLinea> {
  const out: Record<string, EstadoLinea> = {};
  for (const v of viajes) for (const p of v.piezas) {
    if (p.estado === "quitada" || p.estado === "no_confirmada" || p.estado === "no_pagada") continue;
    const href = `/arma-tu-viaje?${new URLSearchParams({ autorizado: v.folio, t: v.t })}#viaje-${v.folio}`;
    out[p.itemId] = p.estado === "cobrado" ? { estado: "reservado", href }
      : { estado: "confirmando", href, plazo: p.plazo, ...(p.estado === "rechazado" ? { nota: pagoCopy(lang).pieza.rechazado } : {}) };
  }
  return out;
}

/** Lecturas reales (D1). `DbReservas` viene armada de afuera. */
// REQ-12398
export async function solicitudesIo(db: import("@/reservas-proveedor/repo").DbReservas): Promise<Parameters<typeof estadosDeSolicitudes>[3]> {
  const { createReservasRepo } = await import("@/reservas-proveedor/repo");
  const repo = createReservasRepo(db);
  const texto = (v: unknown) => (v == null ? null : v instanceof Date || typeof v === "number" ? new Date(v).toISOString() : String(v));
  return {
    corte: (ref) => repo.corteEnviada(ref),
    solicitudes: async (email, fechas) => (await db.all<Record<string, unknown>>(
      `SELECT r."ref", r."tripCode", r."date", p."status" AS "pago", p."updatedAt" AS "pagoAt",
        (SELECT o."status" FROM "OctoBooking" o WHERE o."requestId"=r."id" ORDER BY o."createdAt" DESC LIMIT 1) AS "proveedor"
       FROM "TripRequest" r LEFT JOIN "Payment" p ON p."id"=(SELECT x."id" FROM "Payment" x WHERE x."requestId"=r."id" ORDER BY x."createdAt" DESC LIMIT 1)
       WHERE lower(r."email")=? AND r."status"<>'closed' AND r."date" IN (${fechas.map(() => "?").join(",")}) ORDER BY r."createdAt" DESC LIMIT 60`, email, ...fechas,
    )).map((x) => ({ ref: String(x.ref), tripCode: String(x.tripCode), date: String(x.date), pago: texto(x.pago), pagoAt: texto(x.pagoAt), proveedor: texto(x.proveedor) })),
  };
}
