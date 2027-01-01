/**
 * REQ-11649 (H-75, spec firmada por Adri el 18-12-2026): «Te armamos tu viaje» en Arma tu viaje: los pasos del recorrido
 * con piezas que ya existen (mapa y fichas, «Tu viaje por día», Mila por WhatsApp). Puro. Solo pinta los pasos que están
 * encendidos: el 3 con el botón de Mila, el 4 con `PASO_CONFIRMA_ON`. REQ-11659: el paso 1 no promete agregar desde el mapa.
 */
import { cartLang, type CartLang } from "./copy";

/** REQ-12543: paso 4 encendido con el texto corregido; sin teléfonos ni correos del operador (REQ-12531). Constante en código: tope de 128 variables. */
// REQ-11649
export const PASO_CONFIRMA_ON = true;

export interface PasoTeArmamos { n: 1 | 2 | 3 | 4; title: string; text: string }
export interface TeArmamosView { title: string; lead: string; steps: PasoTeArmamos[]; milaButton: string; milaLead: string; /** REQ-11650 */ visaTitle: string; /** REQ-12364 */ mapLink: string }

type Copy = { title: string; lead: string; steps: [string, string][]; milaButton: string; milaLead: string; visaTitle: string; mapLink: string };

const COPY: Record<CartLang, Copy> = {
  es: {
    title: "Te armamos tu viaje", lead: "Junta varias ciudades en un solo viaje, paso a paso.",
    steps: [
      ["Elige tus ciudades", "Explora cada ciudad en el mapa y agrega sus experiencias desde su ficha."],
      ["Recibe tu plan día a día", "Aquí ves tu viaje por fecha, con el precio final y los complementos de cada destino."],
      ["Revísalo con Mila y reserva", "Mila ve tu viaje por WhatsApp, resuelve tus dudas y te ayuda a reservar."],
      ["Te confirmamos cada tour", "Cuando cada tour queda confirmado, lo ves en tu itinerario con el punto de encuentro y el botón para hablar con tu guía."],
    ],
    milaButton: "Revisar mi viaje con Mila", milaLead: "Mila ve las piezas de tu viaje y te ayuda por WhatsApp.",
    visaTitle: "Visa y requisitos de tu viaje", mapLink: "Ver el mapa",
  },
  en: {
    title: "We build your trip", lead: "Put several cities into one trip, step by step.",
    steps: [
      ["Choose your cities", "Explore each city on the map and add its experiences from their listing."],
      ["Get your day-by-day plan", "See your trip by date here, with the final price and the extras for each destination."],
      ["Review it with Mila and book", "Mila sees your trip on WhatsApp, answers your questions and helps you book."],
      ["We confirm every tour", "Once each tour is confirmed, you see it in your itinerary with the meeting point and a button to talk to your guide."],
    ],
    milaButton: "Review my trip with Mila", milaLead: "Mila sees the pieces of your trip and helps you on WhatsApp.",
    visaTitle: "Visa and entry requirements for your trip", mapLink: "Open the map",
  },
  pt: {
    title: "Montamos sua viagem", lead: "Junte várias cidades em uma só viagem, passo a passo.",
    steps: [
      ["Escolha suas cidades", "Explore cada cidade no mapa e adicione as experiências pela página de cada uma."],
      ["Receba seu plano dia a dia", "Aqui você vê sua viagem por data, com o preço final e os complementos de cada destino."],
      ["Revise com a Mila e reserve", "A Mila vê sua viagem pelo WhatsApp, tira suas dúvidas e ajuda você a reservar."],
      ["Confirmamos cada passeio", "Quando cada passeio é confirmado, ele aparece no seu itinerário com o ponto de encontro e o botão para falar com o guia."],
    ],
    milaButton: "Revisar minha viagem com a Mila", milaLead: "A Mila vê as peças da sua viagem e ajuda você pelo WhatsApp.",
    visaTitle: "Visto e requisitos da sua viagem", mapLink: "Ver o mapa",
  },
  fr: {
    title: "Nous construisons votre voyage", lead: "Réunissez plusieurs villes en un seul voyage, étape par étape.",
    steps: [
      ["Choisissez vos villes", "Explorez chaque ville sur la carte et ajoutez ses expériences depuis leur fiche."],
      ["Recevez votre plan jour par jour", "Voyez ici votre voyage par date, avec le prix final et les compléments de chaque destination."],
      ["Vérifiez-le avec Mila et réservez", "Mila voit votre voyage sur WhatsApp, répond à vos questions et vous aide à réserver."],
      ["Nous confirmons chaque visite", "Dès qu'une visite est confirmée, vous la voyez dans votre itinéraire avec le point de rendez-vous et le bouton pour parler à votre guide."],
    ],
    milaButton: "Vérifier mon voyage avec Mila", milaLead: "Mila voit les éléments de votre voyage et vous aide sur WhatsApp.",
    visaTitle: "Visa et conditions d'entrée de votre voyage", mapLink: "Voir la carte",
  },
  it: {
    title: "Ti organizziamo il viaggio", lead: "Unisci più città in un solo viaggio, passo dopo passo.",
    steps: [
      ["Scegli le tue città", "Esplora ogni città sulla mappa e aggiungi le esperienze dalla loro scheda."],
      ["Ricevi il tuo piano giorno per giorno", "Qui vedi il tuo viaggio per data, con il prezzo finale e i servizi aggiuntivi di ogni destinazione."],
      ["Rivedilo con Mila e prenota", "Mila vede il tuo viaggio su WhatsApp, risponde ai tuoi dubbi e ti aiuta a prenotare."],
      ["Ti confermiamo ogni tour", "Quando ogni tour è confermato, lo vedi nel tuo itinerario con il punto d'incontro e il pulsante per parlare con la guida."],
    ],
    milaButton: "Rivedi il mio viaggio con Mila", milaLead: "Mila vede le parti del tuo viaggio e ti aiuta su WhatsApp.",
    visaTitle: "Visto e requisiti d'ingresso del tuo viaggio", mapLink: "Vedi la mappa",
  },
  de: {
    title: "Wir stellen Ihre Reise zusammen", lead: "Verbinden Sie mehrere Städte zu einer Reise, Schritt für Schritt.",
    steps: [
      ["Wählen Sie Ihre Städte", "Entdecken Sie jede Stadt auf der Karte und fügen Sie Erlebnisse auf ihrer Seite hinzu."],
      ["Erhalten Sie Ihren Tagesplan", "Hier sehen Sie Ihre Reise nach Datum, mit Endpreis und den Extras jedes Reiseziels."],
      ["Mit Mila prüfen und buchen", "Mila sieht Ihre Reise auf WhatsApp, beantwortet Ihre Fragen und hilft Ihnen beim Buchen."],
      ["Wir bestätigen jede Tour", "Sobald eine Tour bestätigt ist, sehen Sie sie in Ihrem Reiseplan mit Treffpunkt und Button, um mit Ihrem Guide zu sprechen."],
    ],
    milaButton: "Meine Reise mit Mila prüfen", milaLead: "Mila sieht die Teile Ihrer Reise und hilft Ihnen auf WhatsApp.",
    visaTitle: "Visum und Einreisebestimmungen Ihrer Reise", mapLink: "Karte ansehen",
  },
};

/** REQ-11649: la vista del bloque en el idioma de la página; `mila` = hay botón de Mila, `confirma` = paso 4 encendido. */
// REQ-11649
export function teArmamos(lang: string | null | undefined, on: { mila: boolean; confirma: boolean }): TeArmamosView {
  const c = COPY[cartLang(lang)];
  const steps = c.steps
    .map(([title, text], i) => ({ n: (i + 1) as PasoTeArmamos["n"], title, text }))
    .filter((s) => (s.n === 3 ? on.mila : s.n === 4 ? on.confirma : true));
  return { title: c.title, lead: c.lead, steps, milaButton: c.milaButton, milaLead: c.milaLead, visaTitle: c.visaTitle, mapLink: c.mapLink };
}
