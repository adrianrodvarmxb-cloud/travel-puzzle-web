// REQ-10837, REQ-10845, REQ-11742: ficha completa de un viaje o tour por su slug, para Mila (/api/agente/detalle) y para
// el conector público (/api/mcp). null = no existe o su proveedor no está entre los encendidos.
import { detalleAgente, proveedorDeViaje, type DetalleAgente } from './lib/detalle';
import { fichaEnPesosFinales } from './lib/precio'; // REQ-11237
import { loadTripFicha, tripFichaDeps } from '@/ficha/source';
import { loadTourFicha, tourFichaDeps } from '@/ficha/source-tour';
import { readMila } from '@/ficha/lib/readers/mila';
import { freetourPromoFlags } from '@/freetour/lib/promo-policy';
import { loadFx } from '@/trips/public-load'; // REQ-11206

export async function cargarDetalle(slug: string, lang: 'es' | 'en', proveedores: ReadonlySet<string>): Promise<DetalleAgente | null> {
    const base = process.env.SITE_URL ?? 'https://travelpuzzle.com.mx';
    const viaje = await loadTripFicha(await tripFichaDeps(), slug, lang);
    if (viaje.load.ok) {
        if (!viaje.path || !proveedores.has(proveedorDeViaje(viaje.agencyId))) return null;
        const rates = await loadFx().catch(() => null);
        const ficha = fichaEnPesosFinales(viaje.load.ficha, rates, 'agencia'); // REQ-11237: viaje de agencia = Stripe
        const read = readMila(ficha, { path: viaje.path });
        return read && detalleAgente(ficha, read, { base, agencyId: viaje.agencyId, rates });
    }
    if (viaje.load.reason !== 'not-found') return null;
    // REQ-10845: no era un viaje; ¿es un tour de Tangol?
    const freetour = freetourPromoFlags(process.env as Record<string, string | undefined>).chatbot; // REQ-11179
    const tour = await loadTourFicha(await tourFichaDeps(), slug, lang, { freetour });
    if (!tour.load.ok || !tour.path || !tour.providerId || !proveedores.has(tour.providerId)) return null;
    const rates = await loadFx().catch(() => null);
    const ficha = fichaEnPesosFinales(tour.load.ficha, rates, tour.providerId); // REQ-11237
    const read = readMila(ficha, { path: tour.path, freetour });
    return read && detalleAgente(ficha, read, { base, agencyId: null, proveedor: tour.providerId, rates });
}
