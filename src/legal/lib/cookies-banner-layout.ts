/**
 * REQ-11017: posición del banner de cookies. Antes, centrado y de hasta 576 px, tapaba el buscador del hero a 1366 y el
 * H1/primera tarjeta a 390 (y era el LCP de /tours en celular). Ahora: franja pegada abajo en celular y tarjeta de 360 px
 * abajo a la derecha en escritorio. Mismos colores, tipografía y texto del dictamen.
 */
export const BANNER_CLASSES =
  "fixed inset-x-0 bottom-0 z-50 flex items-center gap-3 border-t border-border bg-background px-3 py-2 text-[11px] leading-snug shadow-lg " +
  "sm:inset-x-auto sm:bottom-4 sm:right-4 sm:max-w-[360px] sm:flex-col sm:items-stretch sm:gap-2 sm:rounded-xl sm:border sm:px-4 sm:py-3 sm:text-xs";

/**
 * REQ-11164 (decisión del PO, 10-12-2026, ola 15): en celular, barra compacta abajo. El texto del dictamen se corta a
 * 2 líneas (sigue completo en la página para lectores de pantalla y se abre con «Leer más»); en escritorio, completo.
 * Así el aviso deja de ser el elemento más grande de /tours en celular (REQ-11138).
 */
export const TEXT_CLASSES = "min-w-0 flex-1 line-clamp-2 sm:line-clamp-none";
export const TEXT_OPEN_CLASSES = "min-w-0 flex-1";

/**
 * REQ-11469 (opción B de REQ-11017, decisión del PO, 16-12-2026): en el inicio (/ y /en), desde escritorio (lg), la
 * tarjeta «En pantalla» del hero empieza a 563 px del borde de arriba. El aviso (misma tarjeta de 360 px a la derecha)
 * se ancla arriba, a 360 px, para terminar antes de ella aunque mida 180 px. El celular y las demás páginas no cambian.
 * Reversible: `AVISO_ARRIBA_EN_INICIO = false` vuelve a la posición de antes.
 */
export const AVISO_ARRIBA_EN_INICIO = true;
export const AVISO_INICIO_TOP_PX = 360;
const CLASES_INICIO_ESCRITORIO = "lg:bottom-auto lg:top-[360px]";

// REQ-11469
export function esRutaInicio(ruta: string | null | undefined): boolean {
  if (!ruta) return false;
  const r = ruta.length > 1 ? ruta.replace(/\/+$/, "") : ruta;
  return r === "/" || r === "/en";
}

// REQ-11469
export function clasesAvisoCookies(ruta: string | null | undefined): string {
  return AVISO_ARRIBA_EN_INICIO && esRutaInicio(ruta) ? `${BANNER_CLASSES} ${CLASES_INICIO_ESCRITORIO}` : BANNER_CLASSES;
}
