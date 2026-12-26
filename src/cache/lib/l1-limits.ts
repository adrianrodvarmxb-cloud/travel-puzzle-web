/**
 * REQ-10994 (INC-032): topes de L1 por familia de llave (prefijo antes de «?» de `cacheKey`).
 * `catalog`: el índice del catálogo pesa ~18 MB por idioma ya parseado (REQ-10993); sin tope, un isolate que atiende
 * varios idiomas acumulaba hasta 6 índices (> 100 MB) y moría con «Worker exceeded memory» (503/1102 en `/tours`).
 * Con 1, el isolate guarda UN índice: al pedir otro idioma, el anterior sale de L1 y se retoma de L2 (sin tocar D1).
 * `destinos`: el árbol de destinos (`getDestinations`) pesa ~10 MB parseado (7 MB de JSON; medido con las proporciones de
 * producción en `src/scripts/medir-arbol-destinos.mjs`); sus llaves solo cambian por banderas del deploy y por versión
 * (`previousKeys`, REQ-1359), así que un isolate nunca necesita dos a la vez: la copia de la versión anterior sale
 * cuando entra la nueva.
 * Las demás familias (fichas, países, inicio…) usan el tope por omisión L1_DEFAULT (REQ-12264).
 */
export const L1_LIMITS: Readonly<Record<string, number>> = Object.freeze({
  catalog: 1,
  tripCardSources: 1, // REQ-11454: la llave cambia con cada edición; sin tope quedarían las copias viejas (4.6 MB cada una)
  destinos: 1,
});
