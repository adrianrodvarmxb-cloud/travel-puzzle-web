/**
 * REQ-11307 (REQ-1562/1563): las tarjetas de la rejilla de /tours bajo el pliegue no se maquetan ni se pintan hasta que
 * se acercan a la pantalla (`content-visibility: auto`). `contain-intrinsic-size: auto 420px` reserva el alto de una
 * tarjeta estándar (foto 4:3 + textos) y luego recuerda el real, para que la barra de desplazamiento no salte.
 * Va en la tarjeta misma (no en un envoltorio): su sombra, el anillo y el «hover» son del propio elemento y no se recortan.
 */
// REQ-11307: desde la 5.ª tarjeta (en escritorio caben hasta 4 por fila; en celular solo la 1.ª se ve al abrir).
export const DEFER_PAINT_FROM = 4;
export const DEFER_PAINT_CLASS = '[content-visibility:auto] [contain-intrinsic-size:auto_420px]';
