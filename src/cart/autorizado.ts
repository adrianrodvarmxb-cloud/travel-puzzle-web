/**
 * REQ-11701 (dictamen 21-12-2026, condiciones 5 y 6): el cliente terminó la sesión de Stripe que retuvo el monto (REQ-12537).
 * Se guarda la tarjeta en su autorización (una sola vez), se crea un cargo pendiente por pieza y se le manda el
 * comprobante con piezas, montos y cuándo se cobra cada una (cl. CUARTA b del contrato PROFECO).
 */
import type { LineaAutorizada } from "./lib/autorizacion-viaje";
import { comprobanteAutorizacion } from "./lib/correos-cargo";

export interface AutorizacionGuardada {
  folio: string; cartId: string; customer: string; email: string; setupSessionId: string; estado: string; idioma: string; textoVersion: string;
  lineas: LineaAutorizada[]; servicios: Record<string, string>; totalMxn: number;
}

export interface AutorizadoDeps {
  leer(folio: string): Promise<AutorizacionGuardada | null>;
  tarjeta(paymentIntent: string): Promise<{ paymentMethod: string; ultimos4: string } | null>;
  /** Pasa a «autorizada» solo si seguía «pendiente» (idempotente). Crea un cargo pendiente por línea. */
  marcar(folio: string, t: { paymentMethod: string; ultimos4: string }, at: Date, cargos: { itemId: string; montoMxn: number; paymentIntent?: string; quitada?: boolean }[]): Promise<boolean>;
  /** Piezas del mismo carrito que ya autorizó en otra sesión de Stripe (dos pestañas): aquí no se piden ni se cobran otra vez. */
  repetidas(cartId: string, folio: string): Promise<string[]>;
  /** Todo estaba ya autorizado: esta sesión se cierra, se libera lo retenido y su tarjeta se borra de Stripe. */
  descartar(folio: string, customer: string): Promise<unknown>;
  enviar(m: { to: string; subject: string; text: string }): Promise<unknown>;
  urlReserva(folio: string): Promise<string>;
  now: Date;
}

// REQ-11701
export async function registrarAutorizacion(ev: { folio: string; sessionId: string; paymentIntent: string }, d: AutorizadoDeps): Promise<boolean> {
  const a = await d.leer(ev.folio);
  if (!a || a.setupSessionId !== ev.sessionId || a.estado !== "pendiente") return false;
  const t = await d.tarjeta(ev.paymentIntent);
  if (!t) throw new Error(`Stripe: ${ev.paymentIntent} sin retención o sin tarjeta`); // Stripe reintenta el aviso
  const rep = new Set(await d.repetidas(a.cartId, a.folio));
  const nuevas = a.lineas.filter((l) => !rep.has(l.itemId));
  if (nuevas.length === 0) { await d.descartar(a.folio, a.customer); return false; }
  const ok = await d.marcar(a.folio, t, d.now, a.lineas.map((l) => ({ itemId: l.itemId, montoMxn: l.montoMxn, paymentIntent: ev.paymentIntent, ...(rep.has(l.itemId) ? { quitada: true } : {}) })));
  if (!ok) return false;
  await (async () => {
    const m = comprobanteAutorizacion({ folio: a.folio, ultimos4: t.ultimos4, autorizadaEl: d.now.toISOString(), totalMxn: Math.round(nuevas.reduce((s, l) => s + l.montoMxn, 0) * 100) / 100, textoVersion: a.textoVersion, urlReserva: await d.urlReserva(a.folio),
      piezas: nuevas.map((l) => ({ servicio: a.servicios[l.itemId] ?? l.itemId, opera: l.opera, fecha: l.fecha, montoMxn: l.montoMxn, politica: l.politica })) }, a.idioma);
    await d.enviar({ to: a.email, subject: m.asunto, text: m.texto });
  })().catch((e) => console.error(`[carrito] comprobante ${a.folio}:`, (e as Error).message));
  return true;
}
