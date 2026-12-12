/**
 * REQ-11313 (decisión del PO, 12-12-2026: «Con consentimiento, como referentes»): consentimiento de cookies analíticas.
 * Se guarda en el almacenamiento local del navegador (no en el servidor: sin bitácora por visitante, REQ-10786) como
 * «<decisión>:<AAAA-MM-DD>». Funciones puras: el componente lee y escribe el almacenamiento (DIP).
 */
export type Consentimiento = "aceptadas" | "necesarias";

/** Interruptor reversible en código (el Worker está en el tope de 128 variables): false regresa al aviso informativo de §B. */
export const ANALITICA_CON_CONSENTIMIENTO = true;

/** Clave nueva: quien solo pulsó «Entendido» (§B) nunca aceptó analítica, así que vuelve a ver el aviso y elige. */
export const CLAVE_CONSENTIMIENTO = "tp_cookies_consentimiento";

/** Evento de ventana que avisa que el visitante acaba de elegir (la analítica lo escucha). */
export const EVENTO_CONSENTIMIENTO = "tp:consentimiento-cookies";

// REQ-11313
export function valorConsentimiento(c: Consentimiento, hoyIso: string): string {
  return `${c}:${hoyIso.slice(0, 10)}`;
}

// REQ-11313: cualquier valor desconocido cuenta como «sin elegir» (nunca como aceptado).
export function leerConsentimiento(raw: string | null | undefined): Consentimiento | null {
  const decision = raw?.split(":")[0];
  return decision === "aceptadas" || decision === "necesarias" ? decision : null;
}

// REQ-11313: el aviso se ve con la bandera encendida mientras el visitante no haya elegido.
export function avisoConsentimientoVisible(d: { encendido: boolean; consentimiento: Consentimiento | null }): boolean {
  return d.encendido && d.consentimiento === null;
}
