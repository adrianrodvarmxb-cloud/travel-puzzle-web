/**
 * REQ-11674 (PO, 19-12-2026, tarjeta «Sí, quitar Tootbus…»): «Completa tu viaje» solo complementa. En la ficha de un
 * servicio no se sugiere el mismo servicio de OTRO proveedor (p. ej. en el bus hop-on hop-off de Big Bus París, el
 * Tootbus de Extime). Regla de dominio para todos los proveedores (REQ-10709), no caso de Big Bus. Pura.
 */

/** Subtipos que se consideran «el mismo servicio». Hoy: bus turístico hop-on hop-off (todo el transporte publicado). */
const HOP_ON = /hop[\s-]?on/i;

/** ¿Es un hop-on hop-off? Se mira en los textos en español del proveedor (título y resumen), que no se traducen. */
// REQ-11674
export function esHopOn(textos: ReadonlyArray<string | null | undefined>): boolean {
  return textos.some((t) => !!t && HOP_ON.test(t));
}

/** Quién vende: `agencyId` del viaje (sin agencia = propio) o el `providerId` del tour. */
export const claveProveedor = (id: string | null | undefined): string => (id ?? "").trim().toLowerCase() || "propios";

export interface OrigenEquivalente { proveedor: string | null; hopOn: boolean }

/** Quita las tarjetas del mismo subtipo que la ficha y de otro proveedor; lo demás (traslados, otros transportes) sigue. */
// REQ-11674
export function sinEquivalentes<T extends { agencyId?: string | null; hopOn?: boolean }>(cards: readonly T[], origen: OrigenEquivalente | null | undefined): T[] {
  if (!origen?.hopOn) return [...cards];
  const mio = claveProveedor(origen.proveedor);
  return cards.filter((c) => !(c.hopOn && claveProveedor(c.agencyId) !== mio));
}

/** Marcas de autobús turístico que venden varios proveedores o en varias duraciones. Una marca nueva es una línea aquí. */
const MARCAS_BUS: ReadonlyArray<readonly [string, RegExp]> = [["Big Bus", /\bbig\s?bus\b/i], ["Tootbus", /\btoot\s?bus\b/i]];

interface TarjetaBus { id: string; title: string; provider?: string | null }
/** Ciudad y precio «desde» en la moneda del proveedor (cada pantalla los guarda en campos distintos). */
export type LeerBus<T> = (c: T) => { ciudad: string | null | undefined; precio: number | null | undefined; moneda: string | null | undefined };

/** Lectura de una `TripCard` (la misma en /traslados y en la ficha). */
export const leerTripCard = (t: { cities: readonly string[]; priceFrom: number | null; currency?: string }) => ({ ciudad: t.cities[0], precio: t.priceFrom, moneda: t.currency });

const marcaBus = (c: TarjetaBus): string | null => MARCAS_BUS.find(([, re]) => re.test(c.title) || re.test(c.provider ?? ""))?.[0] ?? null;

/** Opciones de la marca y ciudad de `c`, de la más barata a la más cara; sin precio al final. Con monedas distintas, el orden de llegada. */
function grupo<T extends TarjetaBus>(cards: readonly T[], c: T, leer: LeerBus<T>): { marca: string; ciudad: string; opciones: T[] } | null {
  const marca = marcaBus(c), ciudad = leer(c).ciudad?.trim();
  if (!marca || !ciudad) return null;
  const opciones = cards.filter((o) => marcaBus(o) === marca && leer(o).ciudad?.trim() === ciudad);
  const unaMoneda = new Set(opciones.map((o) => leer(o).moneda)).size === 1;
  return { marca, ciudad, opciones: unaMoneda ? opciones.sort((a, b) => (leer(a).precio ?? Infinity) - (leer(b).precio ?? Infinity) || 0) : opciones };
}

/** Listados: una sola tarjeta por marca y ciudad («Big Bus París», «Tootbus París»), la más barata; su ficha enseña las demás. */
// REQ-11715
export function unaTarjetaPorMarca<T extends TarjetaBus>(cards: readonly T[], leer: LeerBus<T>): T[] {
  const vistas = new Set<string>();
  return cards.flatMap((c) => {
    const g = grupo(cards, c, leer);
    if (!g || g.opciones.length < 2) return [c];
    const clave = `${g.marca}|${g.ciudad}`;
    if (vistas.has(clave)) return [];
    vistas.add(clave);
    return [{ ...g.opciones[0], title: `${g.marca} ${g.ciudad}` }];
  });
}

/** Ficha: todas las opciones de su marca en su ciudad; null si es la única. */
// REQ-11715
export function opcionesDeMarca<T extends TarjetaBus>(cards: readonly T[], id: string, leer: LeerBus<T>): { marca: string; opciones: T[] } | null {
  const c = cards.find((x) => x.id === id);
  const g = c ? grupo(cards, c, leer) : null;
  return g && g.opciones.length > 1 ? { marca: g.marca, opciones: g.opciones } : null;
}
