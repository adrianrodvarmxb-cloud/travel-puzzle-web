/**
 * REQ-12336: una sola página por ciudad. Los proveedores repiten la misma ciudad con otro nombre y otro id: aquí queda
 * qué id de City se une a cuál (ids de producción, 24-12-2026). El sync guarda los tours en la que queda y la vieja, ya
 * vacía, redirige. Solo la misma ciudad: los homónimos (Córdoba de España, San Juan de Puerto Rico…) no van aquí.
 * Los de FREETOUR se registran también en src/geo/data/city-aliases.csv. Puro.
 */
export const CIUDAD_UNIDA: Readonly<Record<number, number>> = {
  6172: 4200, // Taipei (REQ-135, REQ-11720)
  5948: 898, // Cartagena de Indias → Cartagena, Colombia
  9000098: 898, // «Cartagena» de Tangol
  39: 9000013, // Córdoba, Argentina
  76: 9000007, // San Juan, Argentina
  317: 9000031, // La Paz, Bolivia
  4549: 9000020, // Colonia del Sacramento, Uruguay
  786: 9000015, // Santiago de Chile
  73: 9000021, // San Fernando del Valle de Catamarca
};

/** El id de la ciudad que queda (el mismo si no está unida). */
export const ciudadQueQueda = (id: number): number => CIUDAD_UNIDA[id] ?? id;

/** Nombre visible cuando el del proveedor se queda corto. Por id: «Colonia» también es la de Alemania. */
export const NOMBRE_UNIDA: Readonly<Record<number, string>> = { 9000020: "Colonia del Sacramento" };

/** Centro de las que quedan con lat/lng vacíos en la base (GeoNames), para que sus tours no pierdan el pin ni la zona. */
export const COORDENADAS_UNIDA: Readonly<Record<number, { lat: number; lng: number }>> = {
  9000013: { lat: -31.4135, lng: -64.18105 },
  9000007: { lat: -31.5375, lng: -68.53639 },
  9000031: { lat: -16.5, lng: -68.15 },
  9000020: { lat: -34.46262, lng: -57.83976 },
  9000015: { lat: -33.45694, lng: -70.64827 },
  9000021: { lat: -28.46957, lng: -65.78524 },
};

const objeto = (v: unknown): Record<string, unknown> => {
  if (typeof v === "string") { try { v = JSON.parse(v); } catch { return {}; } }
  return v && typeof v === "object" ? (v as Record<string, unknown>) : {};
};

/** Traducciones de la ciudad más los nombres de sus unidas: «Santiago» sigue encontrando a Santiago de Chile en el buscador. */
export function conNombresUnidos(id: number, cities: ReadonlyMap<number, unknown>): unknown {
  const viejas = Object.entries(CIUDAD_UNIDA).filter(([v, q]) => q === id && cities.has(Number(v)));
  if (!viejas.length) return cities.get(id) ?? null;
  return Object.assign({ ...objeto(cities.get(id)) }, ...viejas.map(([v]) => Object.fromEntries(Object.entries(objeto(cities.get(Number(v)))).map(([l, n]) => [`${l}:${v}`, n]))));
}
