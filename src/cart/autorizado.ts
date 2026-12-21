/**
 * REQ-11701 (dictamen 21-12-2026, condiciones 5 y 6): el cliente terminó la sesión de Stripe que verificó su tarjeta.
 * Se guarda la tarjeta en su autorización (una sola vez), se crea un cargo pendiente por pieza y se le manda el
 * comprobante con piezas, montos y cuándo se cobra cada una (cl. CUARTA b del contrato PROFECO).
 */
import type { LineaAutorizada } from "./lib/autorizacion-viaje";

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
  now: Date;
}

const mxn = (n: number) => n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// REQ-11701
export function comprobanteAutorizacion(a: AutorizacionGuardada, ultimos4: string, fecha: string): { subject: string; text: string } {
  const lineas = a.lineas.map((l) => `- ${a.servicios[l.itemId] ?? l.itemId} · opera ${l.opera} · ${l.fecha} · $${mxn(l.montoMxn)} MXN · ${l.politica}. Se cobra al confirmar el prestador, a más tardar el ${l.fecha}.`);
  return {
    subject: `Tu autorización para el viaje ${a.folio}`,
    text: [
      `Autorizaste el ${fecha} a Travel Puzzle a cobrar en tu tarjeta •••• ${ultimos4} cada servicio de esta lista, una sola vez y solo cuando su prestador lo confirme:`,
      ...lineas,
      `Total máximo: $${mxn(a.totalMxn)} MXN.`,
      `Te escribimos antes de cada cobro. Si un prestador no confirma, ese servicio no se cobra. Puedes quitar un servicio sin confirmar, o tu tarjeta, cuando quieras desde el enlace de tu reserva o en Mi cuenta.`,
      `Folio ${a.folio} · texto ${a.textoVersion} · idioma ${a.idioma}.`,
    ].join("\n"),
  };
}

// REQ-11701
export async function registrarAutorizacion(ev: { folio: string; sessionId: string; setupIntent: string }, d: AutorizadoDeps): Promise<boolean> {
  const a = await d.leer(ev.folio);
  if (!a || a.setupSessionId !== ev.sessionId || a.estado !== "pendiente") return false;
  const t = await d.tarjeta(ev.setupIntent);
  if (!t) throw new Error(`Stripe: SetupIntent ${ev.setupIntent} sin tarjeta`); // Stripe reintenta el aviso
  const ok = await d.marcar(a.folio, t, d.now, a.lineas.map((l) => ({ itemId: l.itemId, montoMxn: l.montoMxn })));
  if (!ok) return false;
  const fecha = d.now.toISOString().slice(0, 10);
  await d.enviar({ to: a.email, ...comprobanteAutorizacion(a, t.ultimos4, fecha) }).catch((e) => console.error(`[carrito] comprobante ${a.folio}:`, (e as Error).message));
  return true;
}
