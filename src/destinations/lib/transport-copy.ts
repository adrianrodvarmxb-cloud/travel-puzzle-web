/**
 * REQ-11427 REQ-11528: tarjetas de la sección Traslados de la ciudad en el idioma de la página. El registro de complementos
 * (src/companions/registry.json) está en español; aquí se traducen título, descripción, «quién lo cobra» (REQ-108),
 * el botón y «A cotizar» con los textos del carrito (cart/lib/copy.ts, REQ-11428). Puro. Español = igual que hoy.
 */
import type { TransportCard } from "./page-model";
import { actionLabelIn, cartCopy, cartLang, categoryTitleIn } from "@/cart/lib/copy";

type L6 = Record<"es" | "en" | "pt" | "fr" | "it" | "de", string>;

/** Textos propios por entrada del registro (las que hoy salen en Traslados). */
const ENTRY: Record<string, { title: (lang: keyof L6) => string; description: L6 }> = {
  kiwitaxi: {
    title: (l) => categoryTitleIn("transfer", l),
    description: {
      es: "Traslado privado con chofer que te espera con tu nombre a la llegada. Precios en dólares (USD).",
      en: "Private transfer with a driver who waits for you with your name on arrival. Prices in US dollars (USD).",
      pt: "Traslado privado com motorista que espera você com seu nome na chegada. Preços em dólares (USD).",
      fr: "Transfert privé avec un chauffeur qui vous attend avec votre nom à l’arrivée. Prix en dollars américains (USD).",
      it: "Transfer privato con autista che ti aspetta con il tuo nome all’arrivo. Prezzi in dollari (USD).",
      de: "Privater Transfer mit einem Fahrer, der Sie bei der Ankunft mit Namensschild erwartet. Preise in US-Dollar (USD).",
    },
  },
  // REQ-11546
  gettransfer: {
    title: (l) => ({ es: "Traslados en más de 150 países", en: "Transfers in over 150 countries", pt: "Traslados em mais de 150 países", fr: "Transferts dans plus de 150 pays", it: "Transfer in oltre 150 paesi", de: "Transfers in über 150 Ländern" } as L6)[l],
    description: {
      es: "Pide tu traslado y elige entre las ofertas de choferes y empresas locales. Lo reservas y lo pagas con GetTransfer.",
      en: "Request your transfer and choose among offers from local drivers and companies. You book and pay with GetTransfer.",
      pt: "Peça seu traslado e escolha entre as ofertas de motoristas e empresas locais. Você reserva e paga com a GetTransfer.",
      fr: "Demandez votre transfert et choisissez parmi les offres de chauffeurs et d’entreprises locales. Vous réservez et payez avec GetTransfer.",
      it: "Richiedi il tuo transfer e scegli tra le offerte di autisti e aziende locali. Prenoti e paghi con GetTransfer.",
      de: "Fragen Sie Ihren Transfer an und wählen Sie unter Angeboten lokaler Fahrer und Firmen. Sie buchen und bezahlen bei GetTransfer.",
    },
  },
  bigbus: {
    title: (l) => ({ es: "Bus turístico hop-on hop-off", en: "Hop-on hop-off sightseeing bus", pt: "Ônibus turístico hop-on hop-off", fr: "Bus touristique hop-on hop-off", it: "Bus turistico hop-on hop-off", de: "Hop-on-Hop-off-Stadtrundfahrt" } as L6)[l],
    description: {
      es: "Recorre la ciudad subiendo y bajando en las paradas que quieras. Si tu ticket de varios días cae en un día de cierre, sigue el siguiente día abierto. Tu asesor lo compra por ti.",
      en: "Explore the city getting on and off at any stop you like. If your multi-day ticket falls on a closing day, it continues on the next open day. Your advisor buys it for you.",
      pt: "Percorra a cidade subindo e descendo nas paradas que quiser. Se o seu ingresso de vários dias cair em um dia de fechamento, ele segue no próximo dia aberto. Seu assessor compra para você.",
      fr: "Parcourez la ville en montant et descendant aux arrêts de votre choix. Si votre billet de plusieurs jours tombe un jour de fermeture, il continue le jour d’ouverture suivant. Votre conseiller l’achète pour vous.",
      it: "Gira la città salendo e scendendo alle fermate che vuoi. Se il tuo biglietto di più giorni cade in un giorno di chiusura, prosegue il giorno di apertura successivo. Il tuo consulente lo acquista per te.",
      de: "Erkunden Sie die Stadt und steigen Sie an jeder Haltestelle ein und aus. Fällt Ihr Mehrtagesticket auf einen Schließtag, gilt es am nächsten Öffnungstag weiter. Ihr Berater kauft es für Sie.",
    },
  },
};

const ACTION_BY_LABEL: Record<string, "widget" | "request" | "deeplink"> = { "Buscar traslado": "widget", "Pedir a Travel Puzzle": "request", "Ver opciones": "deeplink" };

// REQ-11427 REQ-11528
export function transportCardIn(card: TransportCard, lang: string): TransportCard {
  if (lang === "es") return card;
  const l = cartLang(lang);
  const c = cartCopy(l);
  const entry = ENTRY[card.id];
  const who = /^Lo reservas con (.+)$/.exec(card.chargedByLabel)?.[1];
  const action = ACTION_BY_LABEL[card.label];
  return {
    ...card,
    title: entry ? entry.title(l) : card.title,
    description: entry ? entry.description[l] : card.description,
    chargedByLabel: who ? c.bookWith(who) : card.chargedByLabel,
    price: card.price === "A cotizar" ? c.quotePrice : card.price,
    label: action ? actionLabelIn(action, l) : card.label,
  };
}
