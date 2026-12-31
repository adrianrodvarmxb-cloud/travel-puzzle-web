/**
 * REQ-665 (Gate 3): title y description de home y /traslados por idioma. Puro. Español = exactamente el texto de
 * siempre (SITE_META y la metadata de /traslados); REQ-11932: pt, fr, de e it en su idioma (traducción de cortesía).
 */
import { SITE_META } from "@/seo/lib/meta";

const EN = {
  home: { title: "We put your trip together: tours & experiences | Travel Puzzle" /* REQ-11547 */, ogTitle: "Travel Puzzle · We put your trip together", description: "Tours with local guides all over the world and Mila, our AI assistant, with you on WhatsApp." },
  traslados: { title: "Airport transfers to your hotel", description: "Book your private transfer from the airport to your hotel and other transport for your trip, with help from Mila, our AI assistant, on WhatsApp." },
};
const PT: typeof EN = {
  home: { title: "Montamos sua viagem: passeios e experiências | Travel Puzzle", ogTitle: "Travel Puzzle · Montamos sua viagem", description: "Passeios com guias locais no mundo todo e a Mila, nossa assistente com IA, acompanha você pelo WhatsApp." },
  traslados: { title: "Traslados do aeroporto ao seu hotel", description: "Reserve seu traslado privado do aeroporto ao hotel e outros transportes para sua viagem, com a ajuda da Mila, assistente com IA, no WhatsApp." },
};
const FR: typeof EN = {
  home: { title: "Nous composons votre voyage : visites guidées | Travel Puzzle", ogTitle: "Travel Puzzle · Nous composons votre voyage", description: "Des visites avec des guides locaux dans le monde entier et Mila, notre assistante IA, qui vous accompagne sur WhatsApp." },
  traslados: { title: "Transferts de l’aéroport à votre hôtel", description: "Réservez votre transfert privé de l’aéroport à l’hôtel et d’autres transports pour votre voyage, avec l’aide de Mila, assistante IA, sur WhatsApp." },
};
const DE: typeof EN = {
  home: { title: "Wir stellen Ihre Reise zusammen: Touren | Travel Puzzle", ogTitle: "Travel Puzzle · Wir stellen Ihre Reise zusammen", description: "Touren mit lokalen Guides auf der ganzen Welt und Mila, unsere KI-Assistentin, die Sie über WhatsApp begleitet." },
  traslados: { title: "Transfers vom Flughafen zum Hotel", description: "Buchen Sie Ihren privaten Transfer vom Flughafen zum Hotel und weitere Transporte für Ihre Reise, mit Hilfe von Mila, unserer KI-Assistentin, über WhatsApp." },
};
const IT: typeof EN = {
  home: { title: "Componiamo il tuo viaggio: tour ed esperienze | Travel Puzzle", ogTitle: "Travel Puzzle · Componiamo il tuo viaggio", description: "Tour con guide locali in tutto il mondo e Mila, la nostra assistente con IA, che ti segue su WhatsApp." },
  traslados: { title: "Trasferimenti dall’aeroporto al tuo hotel", description: "Prenota il tuo trasferimento privato dall’aeroporto all’hotel e altri trasporti per il viaggio, con l’aiuto di Mila, assistente con IA, su WhatsApp." },
};
const ES = {
  home: { title: SITE_META.searchTitle /* REQ-11581 */, ogTitle: SITE_META.title, description: SITE_META.searchDescription /* REQ-11581 */ },
  traslados: { title: "Traslados del aeropuerto a tu hotel", description: "Reserva tu traslado privado del aeropuerto a tu hotel y otros transportes para tu viaje, con la ayuda de Mila, asistente con IA, por WhatsApp." },
};

// REQ-665
export const pageCopy = (lang: string) => ({ es: ES, pt: PT, fr: FR, de: DE, it: IT } as Record<string, typeof EN>)[lang] ?? EN;
