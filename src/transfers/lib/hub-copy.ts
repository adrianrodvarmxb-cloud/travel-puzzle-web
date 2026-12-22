/**
 * REQ-11784: textos de /traslados en el idioma de la página. El registro (src/companions/registry.json) está en español;
 * las tarjetas reutilizan `transportCardIn` (Traslados de la ciudad) y aquí van los de la página, los grupos y los sellos.
 * Puro. Español = igual que antes.
 */
import { cartLang, type CartLang } from "@/cart/lib/copy";
import type { HubGroup } from "@/companions/lib/registry";
import { transportCardIn } from "@/destinations/lib/transport-copy";
import { TRANSPORT_SECTION_ID } from "@/trips/lib/public";

export interface HubLabels { includes: string; cityOne: string; cityMany: string }
export interface TrasladosCopy {
  eyebrow: string; h1: string; intro: string; pickTour: string; goToTrip: string;
  busTitle: string; busIntro: string; labels: HubLabels;
}

const COPY: Record<CartLang, TrasladosCopy> = {
  es: {
    eyebrow: "Traslados", h1: "Transporte para tu viaje",
    intro: "Complementos para moverte en tu destino. También aparecen en «Arma tu viaje», junto a tu tour, con la ciudad y la fecha ya escritas. Cada tarjeta dice quién lo cobra.",
    pickTour: "Elegir un tour", goToTrip: "Ir a Arma tu viaje",
    busTitle: "Transporte turístico", busIntro: "Buses turísticos para moverte por la ciudad a tu ritmo.",
    labels: { includes: "Incluye", cityOne: "Disponible en 1 ciudad", cityMany: "Disponible en {n} ciudades" },
  },
  en: {
    eyebrow: "Transfers", h1: "Transport for your trip",
    intro: "Extras to get around at your destination. You will also find them in “Build your trip”, next to your tour, with the city and date already filled in. Each card tells you who charges for it.",
    pickTour: "Choose a tour", goToTrip: "Go to Build your trip",
    busTitle: "Sightseeing transport", busIntro: "Sightseeing buses to explore the city at your own pace.",
    labels: { includes: "Includes", cityOne: "Available in 1 city", cityMany: "Available in {n} cities" },
  },
  pt: {
    eyebrow: "Traslados", h1: "Transporte para sua viagem",
    intro: "Complementos para se locomover no seu destino. Eles também aparecem em «Monte sua viagem», ao lado do seu tour, com a cidade e a data já preenchidas. Cada cartão diz quem faz a cobrança.",
    pickTour: "Escolher um tour", goToTrip: "Ir para Monte sua viagem",
    busTitle: "Transporte turístico", busIntro: "Ônibus turísticos para percorrer a cidade no seu ritmo.",
    labels: { includes: "Inclui", cityOne: "Disponível em 1 cidade", cityMany: "Disponível em {n} cidades" },
  },
  fr: {
    eyebrow: "Transferts", h1: "Transport pour votre voyage",
    intro: "Des compléments pour vous déplacer à destination. Vous les retrouvez aussi dans « Composez votre voyage », à côté de votre visite, avec la ville et la date déjà remplies. Chaque carte indique qui encaisse le paiement.",
    pickTour: "Choisir une visite", goToTrip: "Aller à Composez votre voyage",
    busTitle: "Transport touristique", busIntro: "Des bus touristiques pour découvrir la ville à votre rythme.",
    labels: { includes: "Comprend", cityOne: "Disponible dans 1 ville", cityMany: "Disponible dans {n} villes" },
  },
  it: {
    eyebrow: "Transfer", h1: "Trasporti per il tuo viaggio",
    intro: "Servizi extra per muoverti a destinazione. Li trovi anche in «Componi il tuo viaggio», accanto al tuo tour, con la città e la data già inserite. Ogni scheda indica chi incassa il pagamento.",
    pickTour: "Scegli un tour", goToTrip: "Vai a Componi il tuo viaggio",
    busTitle: "Trasporto turistico", busIntro: "Bus turistici per girare la città al tuo ritmo.",
    labels: { includes: "Include", cityOne: "Disponibile in 1 città", cityMany: "Disponibile in {n} città" },
  },
  de: {
    eyebrow: "Transfers", h1: "Transport für Ihre Reise",
    intro: "Extras, um an Ihrem Reiseziel mobil zu sein. Sie finden sie auch unter „Stellen Sie Ihre Reise zusammen“, neben Ihrer Tour, mit bereits ausgefüllter Stadt und Datum. Jede Karte zeigt, wer den Betrag berechnet.",
    pickTour: "Tour auswählen", goToTrip: "Zur Reisezusammenstellung",
    busTitle: "Touristischer Transport", busIntro: "Sightseeing-Busse, um die Stadt in Ihrem Tempo zu erkunden.",
    labels: { includes: "Enthält", cityOne: "In 1 Stadt verfügbar", cityMany: "In {n} Städten verfügbar" },
  },
};

type Other = Record<Exclude<CartLang, "es">, string>;
const pay = (who: string): Other => ({ en: `You pay ${who}`, pt: `Você paga na ${who}`, fr: `Paiement sur ${who}`, it: `Paghi su ${who}`, de: `Zahlung bei ${who}` });

/** Títulos de grupo y sellos, por su texto en español (los de registry.json; la prueba exige que no falte ninguno). */
const TEXT: Record<string, Other> = {
  "Transporte": { en: "Transport", pt: "Transporte", fr: "Transport", it: "Trasporti", de: "Transport" },
  "Conectividad": { en: "Connectivity", pt: "Conectividade", fr: "Connexion", it: "Connettività", de: "Internet unterwegs" },
  "Guarda equipaje": { en: "Luggage storage", pt: "Guarda-volumes", fr: "Consigne à bagages", it: "Deposito bagagli", de: "Gepäckaufbewahrung" },
  "Te espera con tu nombre": { en: "Waits with your name", pt: "Espera com seu nome", fr: "Vous attend avec votre nom", it: "Ti aspetta con il tuo nome", de: "Wartet mit Namensschild" },
  "Traslado privado": { en: "Private transfer", pt: "Traslado privado", fr: "Transfert privé", it: "Transfer privato", de: "Privater Transfer" },
  "Precios en USD": { en: "Prices in USD", pt: "Preços em USD", fr: "Prix en USD", it: "Prezzi in USD", de: "Preise in USD" },
  "Compara ofertas de choferes": { en: "Compare driver offers", pt: "Compare ofertas de motoristas", fr: "Comparez les offres", it: "Confronta le offerte", de: "Fahrerangebote vergleichen" },
  "Auto, van o minibús": { en: "Car, van or minibus", pt: "Carro, van ou micro-ônibus", fr: "Voiture, van ou minibus", it: "Auto, van o minibus", de: "Auto, Van oder Minibus" },
  "Aeropuertos y puertos": { en: "Airports and ports", pt: "Aeroportos e portos", fr: "Aéroports et ports", it: "Aeroporti e porti", de: "Flughäfen und Häfen" },
  "Solo ida o ida y vuelta": { en: "One way or round trip", pt: "Só ida ou ida e volta", fr: "Aller simple ou aller-retour", it: "Solo andata o andata e ritorno", de: "Einfach oder hin und zurück" },
  "Sube y baja cuando quieras": { en: "Hop on and off as you like", pt: "Suba e desça quando quiser", fr: "Montez et descendez à volonté", it: "Sali e scendi quando vuoi", de: "Beliebig ein- und aussteigen" },
  "Reserva en línea": { en: "Book online", pt: "Reserva on-line", fr: "Réservation en ligne", it: "Prenoti online", de: "Online buchen" },
  "Sin cambiar de chip": { en: "No SIM swap", pt: "Sem trocar de chip", fr: "Sans changer de carte SIM", it: "Senza cambiare SIM", de: "Ohne SIM-Wechsel" },
  "5 % con el código TRAVELPUZZLE": { en: "5% off with code TRAVELPUZZLE", pt: "5% com o código TRAVELPUZZLE", fr: "5 % avec le code TRAVELPUZZLE", it: "5% con il codice TRAVELPUZZLE", de: "5 % mit Code TRAVELPUZZLE" },
  "Llegada o salida": { en: "Arrival or departure", pt: "Chegada ou partida", fr: "Arrivée ou départ", it: "Arrivo o partenza", de: "An- oder Abreise" },
  "Cerca de estaciones": { en: "Near stations", pt: "Perto de estações", fr: "Près des gares", it: "Vicino alle stazioni", de: "In Bahnhofsnähe" },
  "Pagas en GetTransfer": pay("GetTransfer"),
  "Pagas en Welcome Pickups": pay("Welcome Pickups"),
  "Pagas en Holafly": pay("Holafly"),
  "Pagas en Radical Storage": pay("Radical Storage"),
};

// REQ-11784
export const trasladosCopy = (lang: string): TrasladosCopy => COPY[cartLang(lang)];

// REQ-11784
export function hubIn(groups: HubGroup[], lang: string): HubGroup[] {
  const l = cartLang(lang);
  if (l === "es") return groups;
  const t = (s: string) => TEXT[s]?.[l] ?? s;
  return groups.map((g) => ({
    ...g,
    title: t(g.title),
    cards: g.cards.map((c) => {
      const { title, description, chargedByLabel, price, label } = transportCardIn({ ...c, href: "", label: c.cta.label, external: false }, l);
      // El catálogo está en esta misma página: con el ancla sola no se pierde el prefijo del idioma.
      const url = c.cta.kind === "catalog" ? { url: `#${TRANSPORT_SECTION_ID}` } : {};
      return { ...c, title, description, chargedByLabel, price, highlights: c.highlights.map(t), cta: { ...c.cta, ...url, label } as typeof c.cta };
    }),
  }));
}
