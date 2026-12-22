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
  welcomepickups: {
    title: (l) => ({ es: "Traslados desde aeropuertos y puertos", en: "Airport and port transfers", pt: "Traslados de aeroportos e portos", fr: "Transferts depuis aéroports et ports", it: "Transfer da aeroporti e porti", de: "Transfers ab Flughäfen und Häfen" } as L6)[l],
    description: {
      es: "Un chofer te recibe en el aeropuerto o el puerto de crucero y te lleva a tu hotel; también viajes por la ciudad. Lo reservas y lo pagas con Welcome Pickups.",
      en: "A driver meets you at the airport or cruise port and takes you to your hotel; city rides too. You book and pay with Welcome Pickups.",
      pt: "Um motorista recebe você no aeroporto ou no porto de cruzeiros e leva você ao hotel; também viagens pela cidade. Você reserva e paga com a Welcome Pickups.",
      fr: "Un chauffeur vous accueille à l’aéroport ou au port de croisière et vous conduit à votre hôtel ; aussi des trajets en ville. Vous réservez et payez avec Welcome Pickups.",
      it: "Un autista ti accoglie in aeroporto o al porto crociere e ti porta in hotel; anche corse in città. Prenoti e paghi con Welcome Pickups.",
      de: "Ein Fahrer empfängt Sie am Flughafen oder Kreuzfahrthafen und bringt Sie zu Ihrem Hotel; auch Fahrten in der Stadt. Sie buchen und bezahlen bei Welcome Pickups.",
    },
  },
  bigbus: {
    title: (l) => ({ es: "Bus turístico hop-on hop-off", en: "Hop-on hop-off sightseeing bus", pt: "Ônibus turístico hop-on hop-off", fr: "Bus touristique hop-on hop-off", it: "Bus turistico hop-on hop-off", de: "Hop-on-Hop-off-Stadtrundfahrt" } as L6)[l],
    description: {
      es: "Recorre la ciudad subiendo y bajando en las paradas que quieras. Si tu ticket de varios días cae en un día de cierre, sigue el siguiente día abierto.",
      en: "Explore the city getting on and off at any stop you like. If your multi-day ticket falls on a closing day, it continues on the next open day.",
      pt: "Percorra a cidade subindo e descendo nas paradas que quiser. Se o seu ingresso de vários dias cair em um dia de fechamento, ele segue no próximo dia aberto.",
      fr: "Parcourez la ville en montant et descendant aux arrêts de votre choix. Si votre billet de plusieurs jours tombe un jour de fermeture, il continue le jour d’ouverture suivant.",
      it: "Gira la città salendo e scendendo alle fermate che vuoi. Se il tuo biglietto di più giorni cade in un giorno di chiusura, prosegue il giorno di apertura successivo.",
      de: "Erkunden Sie die Stadt und steigen Sie an jeder Haltestelle ein und aus. Fällt Ihr Mehrtagesticket auf einen Schließtag, gilt es am nächsten Öffnungstag weiter.",
    },
  },
  // REQ-11784
  holafly: {
    title: (l) => ({ es: "Internet en tu viaje con eSIM", en: "Internet on your trip with an eSIM", pt: "Internet na sua viagem com eSIM", fr: "Internet en voyage avec une eSIM", it: "Internet in viaggio con la eSIM", de: "Internet auf Reisen mit eSIM" } as L6)[l],
    description: {
      es: "Llega con internet en tu celular, sin cambiar de chip. La compras y la activas con Holafly; con el código TRAVELPUZZLE tienes 5 % de descuento.",
      en: "Arrive with internet on your phone, without swapping your SIM. You buy and activate it with Holafly; the code TRAVELPUZZLE gives you 5% off.",
      pt: "Chegue com internet no celular, sem trocar de chip. Você compra e ativa com a Holafly; com o código TRAVELPUZZLE você tem 5% de desconto.",
      fr: "Arrivez avec internet sur votre téléphone, sans changer de carte SIM. Vous l’achetez et l’activez avec Holafly ; le code TRAVELPUZZLE vous donne 5 % de réduction.",
      it: "Arrivi con internet sul telefono, senza cambiare SIM. La acquisti e la attivi con Holafly; con il codice TRAVELPUZZLE hai il 5% di sconto.",
      de: "Kommen Sie mit Internet auf dem Handy an, ohne die SIM zu wechseln. Sie kaufen und aktivieren sie bei Holafly; mit dem Code TRAVELPUZZLE erhalten Sie 5 % Rabatt.",
    },
  },
  radicalstorage: {
    title: (l) => ({ es: "Guarda tu equipaje en la ciudad", en: "Store your luggage in the city", pt: "Guarde sua bagagem na cidade", fr: "Déposez vos bagages en ville", it: "Lascia i bagagli in città", de: "Gepäck in der Stadt aufbewahren" } as L6)[l],
    description: {
      es: "Deja tus maletas el día de llegada o de salida y recorre la ciudad sin cargarlas. Lo reservas y lo pagas con Radical Storage.",
      en: "Leave your bags on arrival or departure day and explore the city without carrying them. You book and pay with Radical Storage.",
      pt: "Deixe suas malas no dia da chegada ou da partida e percorra a cidade sem carregá-las. Você reserva e paga com a Radical Storage.",
      fr: "Laissez vos valises le jour de l’arrivée ou du départ et visitez la ville sans les porter. Vous réservez et payez avec Radical Storage.",
      it: "Lascia le valigie il giorno di arrivo o di partenza e gira la città senza portarle. Prenoti e paghi con Radical Storage.",
      de: "Geben Sie Ihre Koffer am An- oder Abreisetag ab und erkunden Sie die Stadt ohne Gepäck. Sie buchen und bezahlen bei Radical Storage.",
    },
  },
};

const ACTION_BY_LABEL: Record<string, "widget" | "request" | "deeplink" | "catalog"> = { "Buscar traslado": "widget", "Pedir a Travel Puzzle": "request", "Ver opciones": "deeplink", "Ver experiencia": "catalog" }; // catalog: REQ-11595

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
