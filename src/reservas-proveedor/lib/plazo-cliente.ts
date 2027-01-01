// Puro · REQ-11373, REQ-11380, REQ-11383 (frente #1206): las fechas que se le dicen al viajero de una reserva bajo
// solicitud, siempre en hora del centro de México y con idioma fijo (render determinista, INC-001). Sin Date.now():
// `heldAt` y `corteAt` llegan por parámetro. Se llama en el servidor (correos y /viajes/gracias), nunca al pintar en cliente.
import { HOLD_EXPIRY_DAYS } from "@/payments/lib/hold-notices";
import { limiteExterior, MARGEN_HORAS } from "./plazo";

const DIA = 86_400_000;
const H = 3_600_000;
const ZONA = "America/Mexico_City";
const ms = (v: string | Date | null | undefined) => (v instanceof Date ? v.getTime() : v ? Date.parse(v) : NaN);

/** REQ-11380: el día en que vence la retención (Stripe la suelta a los 7 días; el barrido la libera ahí). */
export function limiteRetencionIso(heldAt: string | Date | null | undefined): string | null {
  const t = ms(heldAt);
  return Number.isFinite(t) ? new Date(t + HOLD_EXPIRY_DAYS * DIA).toISOString() : null;
}

/**
 * REQ-11373, REQ-11383: antes de cuándo le confirmamos. Con la solicitud ya pedida al operador, su corte; si no (proveedor
 * aún sin solicitud automática, o esperando el «sí» del PO), el corte de la retención: 7 días − 24 h desde que se retuvo.
 */
export function confirmarAntesDeIso(p: { corteAt?: string | null; heldAt: string | Date | null | undefined }): string | null {
  const corte = ms(p.corteAt ?? null);
  if (Number.isFinite(corte)) return new Date(corte).toISOString();
  const lim = limiteRetencionIso(p.heldAt);
  return lim ? new Date(Date.parse(lim) - MARGEN_HORAS * H).toISOString() : null;
}

/** Proveedores que sí nos dieron por escrito en cuánto confirman (Exotic, cl. 3.4: 48 h). Los demás no han dado plazo. */
const DIERON_PLAZO = new Set(["exotic-escapes"]);

/**
 * REQ-12424 (PO, 26-12-2026, «Sí, preguntarles»): el límite que ve el CLIENTE. Las 24 h por omisión son nuestras (para los
 * recordatorios), no una promesa del operador: sin plazo suyo, el límite es el de la retención (6 días) o 24 h antes del tour.
 */
export function corteParaCliente(s: { proveedorId: string; corteAt: string | null; createdAt: string; detalle: { fecha?: string; hora?: string | null } }): string | null {
  if (!s.corteAt || DIERON_PLAZO.has(s.proveedorId) || !Number.isFinite(Date.parse(s.createdAt))) return s.corteAt;
  return limiteExterior(new Date(s.createdAt), undefined, { date: s.detalle.fecha ?? "", time: s.detalle.hora ?? "" });
}

/** REQ-11428: también pt/fr/it/de (idioma fijo por petición, en el servidor). */
export type IdiomaCliente = "es" | "en" | "pt" | "fr" | "it" | "de";
const LOCALE: Record<IdiomaCliente, string> = { es: "es-MX", en: "en-US", pt: "pt-BR", fr: "fr-FR", it: "it-IT", de: "de-DE" };
const ZONA_TXT: Record<IdiomaCliente, string> = { es: "hora del centro de México", en: "Mexico City time", pt: "horário da Cidade do México", fr: "heure de Mexico", it: "ora di Città del Messico", de: "Ortszeit Mexiko-Stadt" };
const fmt = (iso: string, idioma: IdiomaCliente, hora: boolean) =>
  new Intl.DateTimeFormat(LOCALE[idioma] ?? "es-MX", {
    timeZone: ZONA, weekday: "long", day: "numeric", month: "long", ...(hora ? { hour: "2-digit", minute: "2-digit", hourCycle: "h23" as const } : {}),
  }).format(new Date(iso));

/** REQ-11380: «domingo, 20 de diciembre» (sin hora). */
export function fechaCliente(iso: string | null, idioma: IdiomaCliente): string | null {
  return iso && Number.isFinite(Date.parse(iso)) ? fmt(iso, idioma, false) : null;
}

/** REQ-11373, REQ-11383: «sábado, 19 de diciembre, 10:00 (hora del centro de México)». */
export function fechaHoraCliente(iso: string | null, idioma: IdiomaCliente): string | null {
  if (!iso || !Number.isFinite(Date.parse(iso))) return null;
  return `${fmt(iso, idioma, true)} (${ZONA_TXT[idioma] ?? ZONA_TXT.es})`; // REQ-11428
}

// REQ-11380
export const fechaLimiteRetencion = (heldAt: string | Date | null | undefined, idioma: IdiomaCliente /* REQ-11539 */) => fechaCliente(limiteRetencionIso(heldAt), idioma);
