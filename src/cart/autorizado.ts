/**
 * REQ-11701 (dictamen 21-12-2026, condiciones 5 y 6): el cliente terminó la sesión de Stripe que verificó su tarjeta.
 * Se guarda la tarjeta en su autorización (una sola vez), se crea un cargo pendiente por pieza y se le manda el
 * comprobante con piezas, montos y cuándo se cobra cada una (cl. CUARTA b del contrato PROFECO).
 */
import type { LineaAutorizada } from "./lib/autorizacion-viaje";
import { comprobanteAutorizacion } from "./lib/correos-cargo";

export interface AutorizacionGuardada {
  folio: string; email: string; setupSessionId: string; estado: string; idioma: string; textoVersion: string;
  lineas: LineaAutorizada[]; servicios: Record<string, string>; totalMxn: number;
}

export interface AutorizadoDeps {
  leer(folio: string): Promise<AutorizacionGuardada | null>;
  tarjeta(setupIntent: string): Promise<{ paymentMethod: string; ultimos4: string } | null>;
  /** Pasa a «autorizada» solo si seguía «pendiente» (idempotente). Crea un cargo pendiente por línea. */
  marcar(folio: string, t: { paymentMethod: string; ultimos4: string }, at: Date, cargos: { itemId: string; montoMxn: number }[]): Promise<boolean>;
  enviar(m: { to: string; subject: string; text: string }): Promise<unknown>;
  urlReserva(folio: string): Promise<string>;
  now: Date;
}

// REQ-11701
export async function registrarAutorizacion(ev: { folio: string; sessionId: string; setupIntent: string }, d: AutorizadoDeps): Promise<boolean> {
  const a = await d.leer(ev.folio);
  if (!a || a.setupSessionId !== ev.sessionId || a.estado !== "pendiente") return false;
  const t = await d.tarjeta(ev.setupIntent);
  if (!t) throw new Error(`Stripe: SetupIntent ${ev.setupIntent} sin tarjeta`); // Stripe reintenta el aviso
  const ok = await d.marcar(a.folio, t, d.now, a.lineas.map((l) => ({ itemId: l.itemId, montoMxn: l.montoMxn })));
  if (!ok) return false;
  await (async () => {
    const m = comprobanteAutorizacion({ folio: a.folio, ultimos4: t.ultimos4, autorizadaEl: d.now.toISOString(), totalMxn: a.totalMxn, textoVersion: a.textoVersion, urlReserva: await d.urlReserva(a.folio),
      piezas: a.lineas.map((l) => ({ servicio: a.servicios[l.itemId] ?? l.itemId, opera: l.opera, fecha: l.fecha, montoMxn: l.montoMxn, politica: l.politica })) }, a.idioma);
    await d.enviar({ to: a.email, subject: m.asunto, text: m.texto });
  })().catch((e) => console.error(`[carrito] comprobante ${a.folio}:`, (e as Error).message));
  return true;
}
