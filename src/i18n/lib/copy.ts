/**
 * REQ-665 (Gate 3): title y description de home y /traslados por idioma. Puro. Español = exactamente el texto de
 * siempre (SITE_META y la metadata de /traslados); los demás idiomas usan el inglés (van con noindex, REQ-662).
 */
import { SITE_META } from "@/seo/lib/meta";

const EN = {
  home: { title: "We put your trip together: tours & experiences | Travel Puzzle" /* REQ-11547 */, ogTitle: "Travel Puzzle · We put your trip together", description: "Tours with local guides all over the world and Mila, our AI assistant, with you on WhatsApp." },
  traslados: { title: "Airport transfers to your hotel", description: "Book your private transfer from the airport to your hotel and other transport for your trip, with help from Mila, our AI assistant, on WhatsApp." },
};
const ES = {
  home: { title: SITE_META.searchTitle /* REQ-11581 */, ogTitle: SITE_META.title, description: SITE_META.searchDescription /* REQ-11581 */ },
  traslados: { title: "Traslados del aeropuerto a tu hotel", description: "Reserva tu traslado privado del aeropuerto a tu hotel y otros transportes para tu viaje, con la ayuda de Mila, asistente con IA, por WhatsApp." },
};

// REQ-665
export const pageCopy = (lang: string) => (lang === "es" ? ES : EN);
