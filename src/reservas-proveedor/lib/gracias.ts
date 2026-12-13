// Puro · REQ-11373 (frente #1206, referentes mínimos 9 y 11): /viajes/gracias de una solicitud bajo pedido lee en el
// servidor el estado del folio y dice la verdad: con retención, «Retuvimos MXN $X; no es un cobro. Te confirmamos antes de
// <fecha y hora>. Si no hay lugar, liberamos sin cargo»; sin retención, «Falta tu tarjeta» con el botón para reintentar.
// Mientras el aviso de Stripe no llega (la página puede abrir antes que el webhook), «Confirmando tu tarjeta…» con recarga.
// Sin Date.now() ni Intl: las fechas llegan ya formateadas y `ahoraMs` por parámetro.
import { formatMXN } from "@/payments/lib/email";

export interface EstadoFolio {
  pago: { estado: string; centavos: number; checkoutUrl: string | null; expiraMs: number | null } | null;
  /** «sábado, 19 de diciembre, 10:00 (hora del centro de México)», ya calculado en el servidor. */
  confirmarAntesDe: string | null;
}

export type VistaGracias =
  | { kind: "retenida"; titulo: string; lineas: string[] }
  | { kind: "confirmando"; titulo: string; lineas: string[]; recargaSeg: number; siguiente: string }
  | { kind: "sin_tarjeta"; titulo: string; lineas: string[]; boton: { href: string; label: string } };

const T = {
  es: {
    titulo: "¡Gracias! Recibimos tu solicitud",
    retuvimos: (m: string) => `Retuvimos ${m} en tu tarjeta; no es un cobro.`,
    antes: (f: string) => `Te confirmamos antes del ${f}.`, pronto: "Te confirmamos con el operador lo antes posible.",
    sinLugar: "Si no hay lugar, liberamos la retención sin cargo.",
    confirmando: "Confirmando tu tarjeta…", confirmandoLead: "Stripe nos está avisando de tu tarjeta; esta página se actualiza sola.",
    falta: "Falta tu tarjeta", faltaLead: "Tu solicitud quedó guardada, pero todavía no retuvimos el importe en tu tarjeta: sin eso no podemos pedir tu lugar al operador.",
    faltaNota: "La retención no es un cobro: solo se cobra si el operador confirma.",
    agregar: "Agregar mi tarjeta", reintentar: "Volver a enviar mi solicitud",
  },
  en: {
    titulo: "Thank you! We received your request",
    retuvimos: (m: string) => `We placed a hold of ${m} on your card; it's not a charge.`,
    antes: (f: string) => `We'll confirm before ${f}.`, pronto: "We'll confirm with the operator as soon as possible.",
    sinLugar: "If there's no space, we release the hold at no charge.",
    confirmando: "Confirming your card…", confirmandoLead: "Stripe is letting us know about your card; this page refreshes by itself.",
    falta: "Your card is missing", faltaLead: "Your request was saved, but we haven't placed the hold on your card yet: without it we can't ask the operator for your spot.",
    faltaNota: "The hold isn't a charge: you're only charged if the operator confirms.",
    agregar: "Add my card", reintentar: "Send my request again",
  },
} as const;

export const RECARGA_SEG = 4;
export const INTENTOS = 8;

// REQ-11373: null = la página de siempre (sin pago de retención, o ya pagada).
export function vistaGracias(e: EstadoFolio, o: { lang: string; ahoraMs: number; tarjetaFalta: boolean; intento: number; volver: string; folio: string }): VistaGracias | null {
  const t = o.lang === "es" ? T.es : T.en;
  const p = e.pago;
  if (!p) return null;
  if (p.estado === "held") return { kind: "retenida", titulo: t.titulo, lineas: [t.retuvimos(formatMXN(p.centavos)), e.confirmarAntesDe ? t.antes(e.confirmarAntesDe) : t.pronto, t.sinLugar] };
  if (p.estado !== "pending" && p.estado !== "expired" && p.estado !== "replaced") return null;
  const vigente = p.estado === "pending" && !!p.checkoutUrl && p.checkoutUrl.startsWith("https://checkout.stripe.com/") && (p.expiraMs ?? 0) > o.ahoraMs;
  if (p.estado === "pending" && !o.tarjetaFalta && o.intento < INTENTOS) {
    return { kind: "confirmando", titulo: t.confirmando, lineas: [t.confirmandoLead], recargaSeg: RECARGA_SEG,
      siguiente: `/viajes/gracias?folio=${encodeURIComponent(o.folio)}&n=${o.intento + 1}` };
  }
  return { kind: "sin_tarjeta", titulo: t.falta, lineas: [t.faltaLead, t.faltaNota],
    boton: vigente ? { href: p.checkoutUrl!, label: t.agregar } : { href: o.volver, label: t.reintentar } };
}

// REQ-11373: «n» de la URL (0 a INTENTOS).
export const intentoDe = (n: string | undefined) => Math.min(INTENTOS, Math.max(0, Number.parseInt(n ?? "0", 10) || 0));
