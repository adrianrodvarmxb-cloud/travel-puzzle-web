// I/O · REQ-11373: el estado del folio para /viajes/gracias (solo lectura): la última retención de la solicitud y, si ya
// salió al operador, su corte. Dependencias por parámetro (DIP); `graciasIo()` arma las reales.
import { confirmarAntesDeIso, fechaHoraCliente } from "./lib/plazo-cliente";
import type { IdiomaCliente } from "./lib/plazo-cliente";
const idiomaCliente = (l: string): IdiomaCliente => (["es", "en", "pt", "fr", "it", "de"].includes(l) ? (l as IdiomaCliente) : "es");
import type { EstadoFolio } from "./lib/gracias";

export interface GraciasIo {
  pago(ref: string): Promise<{ estado: string; centavos: number; checkoutUrl: string | null; expira: Date | null; actualizado: Date | null; /** REQ-11154: pago con enlace (cobro directo), sin retención. */ conEnlace?: boolean } | null>;
  corteEnviada(ref: string): Promise<string | null>;
}

// REQ-11373; REQ-11154: un pago con enlace nunca habla de retención
export async function cargarEstadoFolio(ref: string, lang: string, io: GraciasIo): Promise<EstadoFolio> {
  const p = await io.pago(ref);
  if (!p || p.conEnlace) return { pago: null, confirmarAntesDe: null };
  const corteAt = p.estado === "held" ? await io.corteEnviada(ref).catch(() => null) : null;
  const iso = p.estado === "held" ? confirmarAntesDeIso({ corteAt, heldAt: p.actualizado }) : null;
  return {
    pago: { estado: p.estado, centavos: p.centavos, checkoutUrl: p.checkoutUrl, expiraMs: p.expira ? p.expira.getTime() : null },
    confirmarAntesDe: fechaHoraCliente(iso, idiomaCliente(lang)) /* REQ-11428 */,
  };
}

/** REQ-11373: Prisma para el pago y D1 (repo de reservas) para el corte. Import diferido: la página no carga esto sin folio. */
export async function graciasIo(): Promise<GraciasIo> {
  const [{ getPrisma }, { createReservasRepo }] = await Promise.all([import("@/lib/prisma"), import("./repo")]);
  const prisma = getPrisma();
  const p = prisma as unknown as { $queryRawUnsafe<T>(q: string, ...v: unknown[]): Promise<T>; $executeRawUnsafe(q: string, ...v: unknown[]): Promise<number> };
  const repo = createReservasRepo({ all: <T,>(sql: string, ...v: unknown[]) => p.$queryRawUnsafe<T[]>(sql, ...v), run: (sql: string, ...v: unknown[]) => p.$executeRawUnsafe(sql, ...v) });
  return {
    async pago(ref) {
      const r = await prisma.tripRequest.findUnique({ where: { ref }, select: { id: true, status: true } });
      if (!r) return null;
      const x = await prisma.payment.findFirst({ where: { requestId: r.id }, orderBy: { createdAt: "desc" },
        select: { status: true, amountCentavos: true, checkoutUrl: true, expiresAt: true, updatedAt: true } });
      return x ? { estado: x.status, centavos: x.amountCentavos, checkoutUrl: x.checkoutUrl ?? null, expira: x.expiresAt ?? null, actualizado: x.updatedAt ?? null, conEnlace: r.status === "quoted" } : null;
    },
    corteEnviada: (ref) => repo.corteEnviada(ref),
  };
}
