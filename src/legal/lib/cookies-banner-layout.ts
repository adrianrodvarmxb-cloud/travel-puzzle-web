/**
 * REQ-11017: posición del banner de cookies. Antes, centrado y de hasta 576 px, tapaba el buscador del hero a 1366 y el
 * H1/primera tarjeta a 390 (y era el LCP de /tours en celular). Ahora: franja pegada abajo en celular y tarjeta de 360 px
 * abajo a la derecha en escritorio. Mismos colores, tipografía y texto del dictamen.
 */
export const BANNER_CLASSES =
  "fixed inset-x-0 bottom-0 z-50 flex items-center gap-3 border-t border-border bg-background px-3 py-2 text-[11px] leading-snug shadow-lg " +
  "sm:inset-x-auto sm:bottom-4 sm:right-4 sm:max-w-[360px] sm:flex-col sm:items-stretch sm:gap-2 sm:rounded-xl sm:border sm:px-4 sm:py-3 sm:text-xs";
