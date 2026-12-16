/**
 * REQ-11163 (PR 4) · Lee «Tu viaje por día» para la página «Arma tu viaje». Recibe la lectura del carrito por
 * parámetro (DIP); si la bandera está apagada no toca la base, y si la lectura falla la sección no sale (regla 7).
 */
import { itineraryView, type ItineraryView } from "./lib/itinerary-view";
import type { CartLang } from "./lib/copy";

// REQ-11163
export async function loadTripByDay(enabled: boolean, read: () => Promise<{ status: number; body: unknown }>, log: (m: string) => void = () => {}, lang: CartLang = "es" /* REQ-11428 */): Promise<ItineraryView> {
  if (!enabled) return itineraryView(null, lang);
  try {
    const r = await read();
    return itineraryView(r.status === 200 ? r.body : null, lang);
  } catch (e) {
    log((e as Error).message);
    return itineraryView(null, lang);
  }
}
