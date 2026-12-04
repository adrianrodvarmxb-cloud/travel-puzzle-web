/**
 * REQ-10994 (INC-032): topes de L1 por familia de llave (prefijo antes de «?» de `cacheKey`).
 * `catalog`: el índice del catálogo pesa ~18 MB por idioma ya parseado (REQ-10993); sin tope, un isolate que atiende
 * varios idiomas acumulaba hasta 6 índices (> 100 MB) y moría con «Worker exceeded memory» (503/1102 en `/tours`).
 * Con 1, el isolate guarda UN índice: al pedir otro idioma, el anterior sale de L1 y se retoma de L2 (sin tocar D1).
 * Las demás familias (fichas, países, inicio…) son chicas y siguen sin tope.
 */
export const L1_LIMITS: Readonly<Record<string, number>> = Object.freeze({
  catalog: 1,
});
