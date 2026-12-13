/**
 * REQ-10788: regla de visibilidad del aviso informativo (§B). Puro.
 * REQ-11395: módulo mínimo que el aviso evalúa al arrancar en todas las páginas (sin textos). cookies.ts lo reexporta.
 */
/** Clave donde el navegador recuerda «Entendido» (almacenamiento local, no una cookie: no hay bitácora por visitante, REQ-10786). */
export const CLAVE_ENTENDIDO = "tp_cookies_entendido";

// REQ-10788: se ve con la bandera encendida y mientras el visitante no haya pulsado «Entendido».
export function bannerVisible(d: { encendido: boolean; entendido: string | null }): boolean {
  return d.encendido && !d.entendido;
}
