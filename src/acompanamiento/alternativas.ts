/**
 * REQ-11360 (frente #1206): carga las alternativas de la misma ciudad y el calendario de la misma ficha para el correo
 * de «no hubo lugar» / «liberamos tu tarjeta». Reutiliza lo del buscador y la venta cruzada: tours publicados de la
 * misma ciudad (sin FREETOUR) y viajes propios de la ciudad o el país (`pickByPlace`, como la venta cruzada).
 * Raíz del dominio: el I/O entra por parámetro. Nunca lanza: sin datos, el correo sale sin el bloque.
 */
import { bookingPagePath } from "@/booking/lib/flow-page";
import { tripPath } from "@/trips/lib/public";
import { elegirAlternativas, type AlternativasCorreo, type CandidatoAlternativa } from "./lib/alternativas";

export interface AlternativasDeps {
  site: string;
  solicitud(ref: string): Promise<{ tripId: string; language: string } | null>;
  tour(id: string): Promise<{ id: string; slug: string | null; cityId: number; cityName: string | null; country: string | null } | null>;
  trip(id: string): Promise<{ id: string; slug: string; countries: string[]; cities: string[] } | null>;
  toursDeCiudad(cityId: number, excluirId: string): Promise<CandidatoAlternativa[]>;
  viajesDe(lugar: { city: string | null; country: string | null }, lang: string): Promise<CandidatoAlternativa[]>;
}

// REQ-11360
export async function alternativasPara(ref: string, d: AlternativasDeps): Promise<AlternativasCorreo | null> {
  try {
    const s = await d.solicitud(ref);
    if (!s?.tripId) return null;
    const tour = await d.tour(s.tripId).catch(() => null);
    if (tour) {
      const calendarioUrl = tour.slug ? `${d.site.replace(/\/+$/, "")}${bookingPagePath(tour.slug)}` : null;
      const [propios, viajes] = await Promise.all([
        d.toursDeCiudad(tour.cityId, tour.id).catch(() => []),
        d.viajesDe({ city: tour.cityName, country: tour.country }, s.language).catch(() => []),
      ]);
      const excluir = [`/tours/${tour.id}`, ...(tour.slug ? [`/tours/${tour.slug}`] : [])];
      return { alternativas: elegirAlternativas([...propios, ...viajes], { site: d.site, excluir }), calendarioUrl };
    }
    const trip = await d.trip(s.tripId).catch(() => null);
    if (!trip) return null;
    const path = tripPath({ slug: trip.slug, countries: trip.countries });
    const viajes = await d.viajesDe({ city: trip.cities[0] ?? null, country: trip.countries[0] ?? null }, s.language).catch(() => []);
    return { alternativas: elegirAlternativas(viajes, { site: d.site, excluir: [path] }), calendarioUrl: `${d.site.replace(/\/+$/, "")}${path}` };
  } catch (e) {
    console.error(`[alternativas] ${ref}:`, (e as Error).message);
    return null;
  }
}
