/**
 * REQ-11413 · Teléfono del operador en el voucher, solo para el día del tour (decisión del PO, 13-12-2026: «El voucher
 * trae el teléfono de emergencia del operador marcado "solo el día del tour"; todo lo demás sigue con Mila»; hallazgo
 * REQ-11393). Puro: sin I/O, sin `Intl` ni fechas.
 * REQ-11414 · Fuente única del número: el convenio o el expediente del proveedor (nunca la API ni un contacto interno).
 * Tangol: cláusula 1.3 (`DESTINATION_ASSISTANCE`); bajo solicitud: `emergencia` de `config-inicial.ts` (REQ-11377);
 * Big Bus: sin número verificable → no se pinta nada. Un número que no parezca teléfono internacional se descarta.
 */
import { esc, UI } from "@/notifications/lib/email-layout";
import { BRAND as B } from "@/notifications/lib/brand";
import { assistanceFor } from "./destination-assistance";

/**
 * REQ-11413: interruptor reversible (no se borra código). En false, los vouchers vuelven a lo de antes: Tangol y Big Bus
 * a las filas de asistencia de REQ-10798 (con el WhatsApp del operador) y bajo solicitud a «Emergencias en destino (24 h)».
 */
export const USAR_BLOQUE_TELEFONO = true;

export type LangTelefono = "es" | "en";

export interface BloqueTelefonoOperador {
  titulo: string;
  telefono: string;
  /** Enlace `tel:+…` para tocar desde el celular. */
  tel: string;
  aviso: string;
}

const T = {
  es: {
    titulo: "Teléfono del operador (solo el día del tour)",
    aviso: "Úsalo solo el día del tour, por ejemplo si no encuentras el punto de encuentro o a tu guía. Para cualquier otra cosa (cambios, cancelaciones o dudas), escríbenos al WhatsApp de Travel Puzzle; ahí te atiende Mila.",
  },
  en: {
    titulo: "Operator phone (tour day only)",
    aviso: "Use it only on the day of the tour, for example if you can't find the meeting point or your guide. For anything else (changes, cancellations or questions), message Travel Puzzle on WhatsApp; Mila will help you there.",
  },
} as const;

const digitos = (s: string) => s.replace(/\D/g, "");

/** Solo un teléfono internacional (+ y de 8 a 15 dígitos); cualquier otra cosa → null (nunca se inventa ni se adivina). */
// REQ-11413
export function telefonoValido(raw: string | null | undefined): string | null {
  const t = raw?.trim() ?? "";
  if (!/^\+\d[\d\s\-().]*$/.test(t)) return null;
  const n = digitos(t).length;
  return n >= 8 && n <= 15 ? t : null;
}

/**
 * REQ-11414: el teléfono de emergencia del operador para el viajero, por proveedor con API (Tangol, Big Bus).
 * Solo el de su convenio (`DESTINATION_ASSISTANCE`); sin entrada → null.
 */
// REQ-11414
export function telefonoOperadorDe(providerId: string | null | undefined): string | null {
  return telefonoValido(assistanceFor(providerId)?.emergencyPhone);
}

/** El bloque «Teléfono del operador (solo el día del tour)»; null si no hay teléfono verificado. */
// REQ-11413
export function bloqueTelefonoOperador(telefono: string | null | undefined, lang: LangTelefono): BloqueTelefonoOperador | null {
  const tel = telefonoValido(telefono);
  if (!tel) return null;
  const t = T[lang === "en" ? "en" : "es"];
  return { titulo: t.titulo, telefono: tel, tel: `tel:+${digitos(tel)}`, aviso: t.aviso };
}

/** HTML del bloque para los correos (vacío si no hay bloque). */
// REQ-11413
export function bloqueTelefonoHtml(b: BloqueTelefonoOperador | null): string {
  if (!b) return "";
  return `<div data-telefono-operador style="margin-top:14px;padding:14px 16px;border:1px solid ${UI.LINE};border-radius:12px">`
    + `<p style="margin:0 0 4px;font-size:13px;color:${B.muted}">${esc(b.titulo)}</p>`
    + `<p style="margin:0 0 6px"><a href="${esc(b.tel)}" style="font-size:16px;font-weight:700;color:${UI.N9};text-decoration:none">${esc(b.telefono)}</a></p>`
    + `<p style="margin:0;font-size:13px;line-height:1.5;color:${UI.N9}">${esc(b.aviso)}</p></div>`;
}

/** Líneas del bloque para el texto plano (vacío si no hay bloque). */
// REQ-11413
export function bloqueTelefonoTexto(b: BloqueTelefonoOperador | null): string[] {
  return b ? [`${b.titulo}: ${b.telefono}`, b.aviso] : [];
}
