/**
 * REQ-11116 (Regla A, REQ-11111, firmada por el PO el 5-12-2026): dentro de cada ciudad y categoría, primero los tours de
 * proveedores que no son FREETOUR y después los de FREETOUR. Regla del dominio para todos los proveedores (REQ-10709). Puro.
 * - Un tour sin `providerId` cuenta como FREETOUR (igual que REQ-831); un viaje propio o de agencia (`kind: "own"`) no.
 * - Orden estable: cada lado conserva el orden que traía (relevancia, reseñas, precio…).
 * - Con `groupOf`, cada grupo conserva sus lugares en la lista y solo se reordena dentro de él.
 * Tras ORDEN_NO_FREETOUR_PRIMERO ("true"); apagada, quien llama no lo aplica y la lista queda igual.
 */
export interface ProviderOf { providerId?: string | null; kind?: string | null }
/** REQ-11218: además del proveedor, el precio (o si es gratis) para separar lo con costo de los free tours. */
export interface CostoOf extends ProviderOf { price?: number | null; free?: boolean }

const FREETOUR = "freetour";

// REQ-11116
export function isNonFreetour({ providerId, kind }: ProviderOf): boolean {
  if (kind === "own") return true;
  const p = (providerId ?? "").trim().toLowerCase();
  return p !== "" && p !== FREETOUR;
}

// REQ-11116
export function nonFreetourFirst<T>(items: readonly T[], providerOf: (x: T) => ProviderOf, groupOf: (x: T) => string = () => ""): T[] {
  const slots = new Map<string, number[]>();
  const members = new Map<string, T[]>();
  items.forEach((x, i) => {
    const g = groupOf(x);
    if (!slots.has(g)) { slots.set(g, []); members.set(g, []); }
    slots.get(g)!.push(i);
    members.get(g)!.push(x);
  });
  const out = [...items];
  for (const [g, idx] of slots) {
    const xs = members.get(g)!;
    const sorted = [...xs.filter((x) => isNonFreetour(providerOf(x))), ...xs.filter((x) => !isNonFreetour(providerOf(x)))];
    idx.forEach((pos, k) => { out[pos] = sorted[k]; });
  }
  return out;
}

// REQ-11116: bandera ORDEN_NO_FREETOUR_PRIMERO (REQ-11117 la enciende).
export function isOrdenNoFreetourPrimero(env: { ORDEN_NO_FREETOUR_PRIMERO?: string }): boolean {
  return env.ORDEN_NO_FREETOUR_PRIMERO === "true";
}

/**
 * REQ-11218 (PO, 11-12-2026: «cuando muestres las experiencias siempre muestres primero las experiencias con costo y
 * después los freetours»; amplía la Regla A de REQ-11111, que solo ordenaba dentro de cada ciudad y categoría).
 * Prioridad: 0 = proveedor que no es FREETOUR o viaje propio; 1 = FREETOUR con costo; 2 = FREETOUR gratis o sin precio.
 */
// REQ-11218
export function prioridadCosto(x: CostoOf): 0 | 1 | 2 {
  if (isNonFreetour(x)) return 0;
  return !x.free && (x.price ?? 0) > 0 ? 1 : 2;
}

/** REQ-11218: orden estable por `prioridadCosto` en TODA la lista (sin agrupar por ciudad); cada nivel conserva su orden. */
// REQ-11218
// REQ-11248: con `gratisPrimero` (el cliente pidió un free tour), los free tours van primero y después el resto en su orden.
export function conCostoPrimero<T>(items: readonly T[], costoOf: (x: T) => CostoOf, o: { gratisPrimero?: boolean } = {}): T[] {
  const niveles: T[][] = [[], [], []];
  for (const it of items) niveles[prioridadCosto(costoOf(it))].push(it);
  return o.gratisPrimero ? [niveles[2], niveles[0], niveles[1]].flat() : niveles.flat();
}

/**
 * REQ-11248 (PO, 11-12-2026: «claro que si de algún destino solo hay free tour pues se muestra lo que el cliente pide
 * correcto??»): es un orden, no un filtro. Si el texto del cliente pide un free tour (free tour, gratis, gratuito,
 * propina, pieza libre, free puzzle), se le da primero. Puro.
 */
// REQ-11248
export function pideGratis(texto: string | null | undefined): boolean {
  const t = (texto ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  return /\bfree\s*(walking\s*)?tours?\b|\bgratis\b|\bgratuit[oa]s?\b|\bsin costo\b|\bpropina\b|\bpieza libre\b|\bfree puzzle\b/.test(t);
}
