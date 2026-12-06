/**
 * REQ-11116 (Regla A, REQ-11111, firmada por el PO el 5-12-2026): dentro de cada ciudad y categoría, primero los tours de
 * proveedores que no son FREETOUR y después los de FREETOUR. Regla del dominio para todos los proveedores (REQ-10709). Puro.
 * - Un tour sin `providerId` cuenta como FREETOUR (igual que REQ-831); un viaje propio o de agencia (`kind: "own"`) no.
 * - Orden estable: cada lado conserva el orden que traía (relevancia, reseñas, precio…).
 * - Con `groupOf`, cada grupo conserva sus lugares en la lista y solo se reordena dentro de él.
 * Tras ORDEN_NO_FREETOUR_PRIMERO ("true"); apagada, quien llama no lo aplica y la lista queda igual.
 */
export interface ProviderOf { providerId?: string | null; kind?: string | null }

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
