// REQ-11236: búsqueda del agente en un solo lugar (la usan /api/agente/buscar y el chequeo /api/agente/salud).
// Orquesta: lee tarjetas, tours y tipo de cambio en paralelo (con sus cachés) y mide cuánto tardó cada parte.
import { buscarViajes, enlacePrellenado, precioTour, proveedorDe } from './lib/catalogo';
import { catalogoDeps, toursParaAgente, viajesParaAgente, type CatalogoDeps } from './catalogo';
import type { FxRates } from '@/trips/lib/money';
import { freetourPromoFlags } from '@/freetour/lib/promo-policy';
import { loadFx } from '@/trips/public-load';
import { cupoDelGrupo } from '@/tangol/lib/por-grupo';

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
  const sitio = env.SITE_URL ?? 'https://travelpuzzle.com.mx';
  const elegidos = buscarViajes([...viajes, ...tours], { q, proveedores, freetour });
  // REQ-11776: la lista guardada puede ser de ayer; el precio de los elegidos se lee al momento. Si D1 falla, el guardado.
  const slugs = elegidos.filter((v) => v.proveedor).map((v) => v.slug);
  const vivos = slugs.length && deps.preciosVivos
    ? await deps.preciosVivos(slugs).catch((e: Error) => { console.warn('[agente] precios:', e.message); return null; }) : null;
  const rates = await fx;
  const precio = (v: (typeof elegidos)[number]) => {
    if (!v.proveedor) return v.price;
    const vivo = vivos?.get(v.slug);
    const porGrupo = v.proveedor === 'tangol' && !!vivo?.externalId && cupoDelGrupo(vivo.externalId) !== null; // REQ-12333
    const base = vivo ? precioTour(v.proveedor, vivo.priceValue, vivo.priceCurrency, 'es', rates) : v.price;
    const p = porGrupo && base ? base.replace('por persona', 'por grupo') : base;
    return p && !p.startsWith('Free tour') ? `Desde ${p}` : p;
  };
  const resultados = elegidos.filter((v) => !v.proveedor || !vivos || vivos.has(v.slug)).map((v) => ({
    slug: v.slug, titulo: v.title, resumen: v.summary.slice(0, 280), lugares: v.places, ciudades: v.cities, tipo: v.kind,
    proveedor: proveedorDe(v), precio: precio(v), duracionDias: v.durationDays, proximasFechas: v.dates.slice(0, 5),
    enlace: enlacePrellenado(sitio, v.path, {}),
  }));
  return { resultados, ms: Date.now() - t0 };
}
