/**
 * REQ-12342 · Precio de venta al público propio (contrato Tangol, cl. 3.3: lo fija Travel Puzzle). En USD por id de tour.
 * Es un piso: si Tangol sube su tarifa por encima, manda la de Tangol. No toca lo que se le paga (su tarifa pública).
 */
export const PRECIO_VENTA_USD: Readonly<Record<number, number>> = { 2177: 31, 2178: 31, 47997: 269 };

// REQ-12342
export const precioDeVenta = (tourId: number, tarifa: number, moneda: string | null): number =>
    moneda === "USD" ? Math.max(tarifa, PRECIO_VENTA_USD[tourId] ?? 0) : tarifa;
