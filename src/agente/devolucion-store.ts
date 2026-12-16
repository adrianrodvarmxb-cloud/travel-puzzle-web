/**
 * REQ-11212 / REQ-11213: lectura y escritura de "ProviderSettlement" (migración 0040). El D1 llega por parámetro (DIP).
 * Si la tabla aún no existe (migración sin aplicar), leer regresa «sin pagar» para todas: nada se reembolsa sin fila.
 */
import { ESTADOS_PROVEEDOR, SIN_LIQUIDACION, type EstadoProveedor, type Liquidacion } from "./lib/devolucion";

type Stmt = { bind(...v: unknown[]): { first<T>(): Promise<T | null>; all<T>(): Promise<{ results: T[] }>; run(): Promise<{ meta?: { changes?: number } }> } };
export type D1Devolucion = { prepare(q: string): Stmt };

type Fila = { requestId: string; estado: string; pagadoEn: string | null; devolucionPedidaEn: string | null; devueltoCentavos: number | null; devueltoEn: string | null; reembolsadoCentavos: number; nota: string };
const aLiq = (f: Fila): Liquidacion => ({
  estado: (ESTADOS_PROVEEDOR as readonly string[]).includes(f.estado) ? (f.estado as EstadoProveedor) : "sin_pagar",
  pagadoEn: f.pagadoEn, devolucionPedidaEn: f.devolucionPedidaEn, devueltoCentavos: f.devueltoCentavos, devueltoEn: f.devueltoEn,
  reembolsadoCentavos: Number(f.reembolsadoCentavos) || 0, nota: f.nota ?? "",
});
const sinTabla = (e: unknown) => /no such table/i.test((e as Error)?.message ?? "");

// REQ-11212
export async function leerLiquidacion(d1: D1Devolucion, requestId: string): Promise<Liquidacion | null> {
  try {
    const f = await d1.prepare('SELECT * FROM "ProviderSettlement" WHERE "requestId" = ?').bind(requestId).first<Fila>();
    return f ? aLiq(f) : null;
  } catch (e) { if (sinTabla(e)) return null; throw e; }
}

// REQ-11212: varias solicitudes a la vez (lo que ve Mila y el gestor).
export async function leerLiquidaciones(d1: D1Devolucion, ids: string[]): Promise<Map<string, Liquidacion>> {
  const m = new Map<string, Liquidacion>();
  if (!ids.length) return m;
  try {
    for (let i = 0; i < ids.length; i += 90) {
      const lote = ids.slice(i, i + 90);
      const { results } = await d1.prepare(`SELECT * FROM "ProviderSettlement" WHERE "requestId" IN (${lote.map(() => "?").join(",")})`).bind(...lote).all<Fila>();
      for (const f of results ?? []) m.set(f.requestId, aLiq(f));
    }
  } catch (e) { if (!sinTabla(e)) throw e; }
  return m;
}

// REQ-11212
export async function guardarLiquidacion(d1: D1Devolucion, requestId: string, l: Liquidacion, ahora: Date): Promise<void> {
  await d1.prepare(`INSERT INTO "ProviderSettlement" ("requestId","estado","pagadoEn","devolucionPedidaEn","devueltoCentavos","devueltoEn","reembolsadoCentavos","nota","updatedAt")
    VALUES (?,?,?,?,?,?,?,?,?)
    ON CONFLICT("requestId") DO UPDATE SET "estado"=excluded."estado","pagadoEn"=excluded."pagadoEn","devolucionPedidaEn"=excluded."devolucionPedidaEn",
      "devueltoCentavos"=excluded."devueltoCentavos","devueltoEn"=excluded."devueltoEn","nota"=excluded."nota","updatedAt"=excluded."updatedAt"`)
    .bind(requestId, l.estado, l.pagadoEn, l.devolucionPedidaEn, l.devueltoCentavos, l.devueltoEn, l.reembolsadoCentavos, l.nota, ahora.toISOString()).run();
}

// REQ-11213: suma lo reembolsado solo si nadie lo cambió entre la lectura y el reembolso (un doble clic no suma dos veces).
export async function sumarReembolsado(d1: D1Devolucion, requestId: string, antes: number, centavos: number, ahora: Date): Promise<boolean> {
  const r = await d1.prepare('UPDATE "ProviderSettlement" SET "reembolsadoCentavos" = ?, "updatedAt" = ? WHERE "requestId" = ? AND "reembolsadoCentavos" = ?')
    .bind(antes + centavos, ahora.toISOString(), requestId, antes).run();
  return (r.meta?.changes ?? 0) > 0;
}

// REQ-11213: lo que deja Mila al cancelar con cobro. No pisa un estado más avanzado (devuelto o sin devolución).
// REQ-11369: `autor` en la nota (Mila por omisión; la cancelación de Big Bus deja «Cliente»).
export async function registrarDevolucion(d1: D1Devolucion, requestId: string, estado: "devolucion_pedida" | "sin_devolucion", nota: string, ahora: Date, autor = "Mila"): Promise<void> {
  const l = (await leerLiquidacion(d1, requestId)) ?? SIN_LIQUIDACION;
  if (l.estado === "devuelto" || l.estado === "sin_devolucion") return;
  const t = ahora.toISOString();
  await guardarLiquidacion(d1, requestId, {
    ...l, estado, devolucionPedidaEn: l.devolucionPedidaEn ?? t,
    ...(estado === "sin_devolucion" && { devueltoCentavos: 0, devueltoEn: t }),
    nota: `${l.nota ? `${l.nota}\n` : ""}[${t.slice(0, 16)}Z ${autor}] ${nota}`,
  }, ahora);
}
