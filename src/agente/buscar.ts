// REQ-11236: búsqueda del agente en un solo lugar (la usan /api/agente/buscar y el chequeo /api/agente/salud).
// Orquesta: lee tarjetas, tours y tipo de cambio en paralelo (con sus cachés) y mide cuánto tardó cada parte.
import { buscarViajes, enlacePrellenado, proveedorDe } from './lib/catalogo';
import { catalogoDeps, toursParaAgente, viajesParaAgente, type CatalogoDeps } from './catalogo';
import type { FxRates } from '@/trips/lib/money';
import { freetourPromoFlags } from '@/freetour/lib/promo-policy';
import { loadFx } from '@/trips/public-load';

export interface ResultadoAgente {
  slug: string; titulo: string; resumen: string; lugares: string; ciudades: string[]; tipo: string; proveedor: string;
  precio: string | null; duracionDias: number | null; proximasFechas: string[]; enlace: string;
}

// REQ-11236
export async function buscarAgente(q: string, proveedores: string[], env: Record<string, string | undefined> = process.env as Record<string, string | undefined>,
  io: { deps?: () => Promise<CatalogoDeps>; fx?: () => Promise<FxRates | null> } = {}): Promise<{ resultados: ResultadoAgente[]; ms: number }> {
  const t0 = Date.now();
  const deps = await (io.deps ?? catalogoDeps)();
  const freetour = freetourPromoFlags(env).chatbot; // REQ-11179
  const pideTours = proveedores.some((p) => !p.startsWith('agencia:') && p !== 'propios');
  const fx = pideTours ? (io.fx ?? loadFx)().catch(() => null) : Promise.resolve(null); // en paralelo con D1, no antes
  const [viajes, tours] = await Promise.all([
    viajesParaAgente(deps, 'es'),
    pideTours ? Promise.all([deps.tours ? deps.tours('es', { freetour }).catch(() => []) : Promise.resolve([]), fx]) // arranca la lectura (L1 single-flight); el error lo registra toursParaAgente
     .then(([, rates]) => toursParaAgente(deps, 'es', undefined, { freetour, rates, q })) : Promise.resolve([]),
  ]);
  const base = env.SITE_URL ?? 'https://travelpuzzle.com.mx';
  const resultados = buscarViajes([...viajes, ...tours], { q, proveedores, freetour }).map((v) => ({
    slug: v.slug, titulo: v.title, resumen: v.summary.slice(0, 280), lugares: v.places, ciudades: v.cities, tipo: v.kind,
    proveedor: proveedorDe(v), precio: v.price, duracionDias: v.durationDays, proximasFechas: v.dates.slice(0, 5),
    enlace: enlacePrellenado(base, v.path, {}),
  }));
  return { resultados, ms: Date.now() - t0 };
}
