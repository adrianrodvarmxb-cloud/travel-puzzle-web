// I/O · REQ-11923: corre en el cron de retenciones (cada hora). Sin PAGO_EXTIME_MODO ni PAGO_BIGBUS_MODO no lee la base.
import { avisoPagoApi, modoPagoApi, PROVEEDORES_API, ventanasDePago, type ReservaPorPagar, type Saldo } from "./lib/pago-api";

export interface DepsPagoApi {
  env: Record<string, string | undefined>;
  ahora: Date;
  /** Reservas CONFIRMED de ese proveedor cuyo último cambio cae en [desde, hasta). */
  confirmadas(provider: string, desde: string, hasta: string): Promise<ReservaPorPagar[]>;
  /** REQ-11924: consulta la reserva en la API del proveedor. null = la API no dice el monto; "cancelada" = no se paga. */
  saldo(provider: string, r: ReservaPorPagar): Promise<Saldo | null | "cancelada">;
  avisarPO(asunto: string, texto: string): Promise<unknown>;
  log?: (m: string) => void;
}

// REQ-11923
export async function recordarPagosApi(d: DepsPagoApi): Promise<{ avisos: number; errores: number }> {
  const r = { avisos: 0, errores: 0 };
  for (const p of PROVEEDORES_API) {
    const modo = modoPagoApi(d.env[p.env]);
    if (!modo) continue;
    for (const v of ventanasDePago(modo, d.ahora)) {
      try {
        const reservas = [];
        for (const x of await d.confirmadas(p.provider, v.desde, v.hasta)) {
          // Una API caída no esconde la reserva: sale sin monto.
          const saldo = await d.saldo(p.provider, x).catch((e) => { d.log?.(`[pago-api] ${x.ref}: ${(e as Error).message}`); return null; });
          if (saldo !== "cancelada") reservas.push({ ...x, saldo });
        }
        const a = avisoPagoApi(p, modo, v.tipo, reservas);
        if (a) { await d.avisarPO(a.asunto, a.texto); r.avisos++; }
      } catch (e) {
        r.errores++;
        d.log?.(`[pago-api] ${p.nombre}: ${(e as Error).message}`);
      }
    }
  }
  return r;
}
