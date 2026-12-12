/**
 * REQ-11329: lee de D1 la reserva con el proveedor (OctoBooking) de las solicitudes del panel.
 * I/O: recibe la base por parámetro. Si la lectura falla, el panel sigue sin esta línea (diseño que tolera fallos).
 */
import { estadoReservaApi, ultimaPorSolicitud, type EstadoReservaApi, type FilaReservaApi } from './lib/estado-admin';

interface D1All {
  prepare(sql: string): { bind(...v: unknown[]): { all<T>(): Promise<{ results?: T[] }> } };
}

type Fila = FilaReservaApi & { requestId: string; createdAt: string };

const TROZO = 90; // D1 acepta hasta 100 parámetros por consulta.

// REQ-11329
export async function reservasApiPorSolicitud(db: D1All, requestIds: string[]): Promise<Map<string, EstadoReservaApi>> {
  const out = new Map<string, EstadoReservaApi>();
  if (requestIds.length === 0) return out;
  try {
    const filas: Fila[] = [];
    for (let i = 0; i < requestIds.length; i += TROZO) {
      const ids = requestIds.slice(i, i + TROZO);
      const res = await db
        .prepare(`SELECT "requestId", "provider", "status", "supplierReference", "delivery", "createdAt" FROM "OctoBooking" WHERE "requestId" IN (${ids.map(() => '?').join(', ')})`)
        .bind(...ids)
        .all<Fila>();
      filas.push(...(res.results ?? []));
    }
    for (const [id, f] of ultimaPorSolicitud(filas)) {
      const e = estadoReservaApi(f);
      if (e) out.set(id, e);
    }
  } catch (e) {
    console.error('[admin-solicitudes] OctoBooking:', (e as Error).message);
  }
  return out;
}
