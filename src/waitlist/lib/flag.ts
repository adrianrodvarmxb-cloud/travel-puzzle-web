/**
 * REQ-11408 · Bandera de la lista de espera (REQ-11165) sin variable nueva: el Worker está en el tope de 128 variables
 * de texto (memoria del proyecto, 11-12-2026), así que viaja como segundo valor de `ADULT_CONTACT_CHECK_ENABLED`, la
 * bandera del mismo formulario de reserva de FREETOUR (como `FICHA_ADDONS_ENABLED` con "panel"/"panel-preview").
 *   "true"                          → como hoy: casilla de adulto encendida, lista de espera apagada.
 *   "true,lista-espera-preview"     → lista de espera solo en hosts de preview (*.workers.dev y local), para el humo.
 *   "true,lista-espera"             → lista de espera en producción (solo con OK del PO).
 *   "…,lista-espera-whatsapp"       → además ofrece el aviso por WhatsApp (solo cuando Mila ya lo puede mandar: plantilla
 *                                     aprobada por Meta y OK del PO). Sin él, el formulario solo promete correo.
 * El primer valor sigue siendo el de la casilla de adulto (`isAdultContactCheckEnabled`). Puro.
 */
import { isPreviewHost } from "@/ficha/lib/flags";

export const WAITLIST_FLAG_VAR = "ADULT_CONTACT_CHECK_ENABLED";

/** Valores después de la primera coma, en minúsculas. */
export function extraTokens(value: string | undefined | null): string[] {
  return (value ?? "").split(",").slice(1).map((t) => t.trim().toLowerCase()).filter(Boolean);
}

// REQ-11408
export function waitlistOn(value: string | undefined | null, host: string | null | undefined): boolean {
  const t = extraTokens(value);
  if (t.includes("lista-espera")) return true;
  return t.includes("lista-espera-preview") && isPreviewHost(host);
}

/** ¿El formulario ofrece también el aviso por WhatsApp? (el copy solo promete lo que hay). */
// REQ-11408
export function waitlistWhatsappOn(value: string | undefined | null): boolean {
  return extraTokens(value).includes("lista-espera-whatsapp");
}
