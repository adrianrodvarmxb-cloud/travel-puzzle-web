/**
 * REQ-11428 (construye REQ-10604 y REQ-10635: «carrito, reserva y eventos salen en cada idioma disponible en la página»).
 * Textos de «Arma tu viaje» en los 6 idiomas del sitio. Puro: sin `Intl` ni reloj (INC-001).
 * El modelo del carrito sigue armándose con sus etiquetas internas en español (tipos cerrados en `switch.ts`,
 * `carousel.ts` y `page-model.ts`); aquí se traducen al pintar, por llave (categoría, tipo de acción, estado), nunca por
 * texto libre. Los mensajes prellenados de WhatsApp siguen en español: los lee el equipo y Mila, que contesta en el
 * idioma del cliente.
 */
import type { CompanionCategory, CarouselCard } from "@/companions/lib/carousel";

export const CART_LANGS = ["es", "en", "pt", "fr", "it", "de"] as const;
export type CartLang = (typeof CART_LANGS)[number];
// REQ-11428
export const cartLang = (lang: string | null | undefined): CartLang => ((CART_LANGS as readonly string[]).includes(lang ?? "") ? (lang as CartLang) : "es");

type L6 = Record<CartLang, string>;

/** Meses cortos (fecha de la primera pieza). */
const MONTHS_SHORT: Record<CartLang, readonly string[]> = {
  es: ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"],
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  pt: ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"],
  fr: ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."],
  it: ["gen", "feb", "mar", "apr", "mag", "giu", "lug", "ago", "set", "ott", "nov", "dic"],
  de: ["Jan.", "Feb.", "März", "Apr.", "Mai", "Juni", "Juli", "Aug.", "Sept.", "Okt.", "Nov.", "Dez."],
};
/** «16 ene 2027» (es) · «16 Jan 2027» (en) · «16. Jan. 2027» (de). */
// REQ-11428
export function shortDateIn(iso: string, lang: CartLang): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return iso;
  const d = Number(m[3]);
  const mon = MONTHS_SHORT[lang][Number(m[2]) - 1];
  return lang === "de" ? `${d}. ${mon} ${m[1]}` : `${d} ${mon} ${m[1]}`;
}

/** Día largo de «Tu viaje por día». */
const DAYS: Record<CartLang, readonly string[]> = {
  es: ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"],
  en: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
  pt: ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"],
  fr: ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"],
  it: ["domenica", "lunedì", "martedì", "mercoledì", "giovedì", "venerdì", "sabato"],
  de: ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"],
};
const MONTHS: Record<CartLang, readonly string[]> = {
  es: ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"],
  en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
  pt: ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"],
  fr: ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"],
  it: ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"],
  de: ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"],
};
/** «sábado 16 de enero de 2027» · «Saturday, January 16, 2027» · «samedi 16 janvier 2027» · «Samstag, 16. Januar 2027». */
// REQ-11428
export function longDayIn(iso: string, lang: CartLang): string {
  const [y, m, d] = iso.split("-").map(Number);
  const wd = DAYS[lang][new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  const mon = MONTHS[lang][m - 1];
  switch (lang) {
    case "en": return `${wd}, ${mon} ${d}, ${y}`;
    case "pt": return `${wd}, ${d} de ${mon} de ${y}`;
    case "fr": case "it": return `${wd} ${d} ${mon} ${y}`;
    case "de": return `${wd}, ${d}. ${mon} ${y}`;
    default: return `${wd} ${d} de ${mon} de ${y}`;
  }
}

const PEOPLE: Record<CartLang, { adult: [string, string]; child: [string, string] }> = {
  es: { adult: ["adulto", "adultos"], child: ["menor", "menores"] },
  en: { adult: ["adult", "adults"], child: ["child", "children"] },
  pt: { adult: ["adulto", "adultos"], child: ["criança", "crianças"] },
  fr: { adult: ["adulte", "adultes"], child: ["enfant", "enfants"] },
  it: { adult: ["adulto", "adulti"], child: ["bambino", "bambini"] },
  de: { adult: ["Erwachsener", "Erwachsene"], child: ["Kind", "Kinder"] },
};
// REQ-11428
export function peopleIn(adults: number, children: number, lang: CartLang): string {
  const p = PEOPLE[lang];
  const a = `${adults} ${p.adult[adults === 1 ? 0 : 1]}`;
  return children ? `${a} · ${children} ${p.child[children === 1 ? 0 : 1]}` : a;
}

/** Qué ofrece cada categoría, en palabras del cliente (el español es `CATEGORY_TITLES` de page-model). */
const CATEGORY: Record<CompanionCategory, L6> = {
  tour: { es: "Un tour para completar el día", en: "A tour to round off your day", pt: "Um tour para completar o dia", fr: "Une visite pour compléter la journée", it: "Un tour per completare la giornata", de: "Eine Tour für den Rest des Tages" },
  day_trip: { es: "Una excursión de un día", en: "A day trip", pt: "Uma excursão de um dia", fr: "Une excursion d’une journée", it: "Una gita di un giorno", de: "Ein Tagesausflug" },
  transfer: { es: "Traslado del aeropuerto a tu hotel", en: "Airport transfer to your hotel", pt: "Traslado do aeroporto ao seu hotel", fr: "Transfert de l’aéroport à votre hôtel", it: "Transfer dall’aeroporto al tuo hotel", de: "Transfer vom Flughafen zu Ihrem Hotel" },
  esim: { es: "eSIM con datos para tu viaje", en: "eSIM with data for your trip", pt: "eSIM com dados para sua viagem", fr: "eSIM avec données pour votre voyage", it: "eSIM con dati per il tuo viaggio", de: "eSIM mit Daten für Ihre Reise" },
  tickets: { es: "Entradas a atracciones", en: "Attraction tickets", pt: "Ingressos para atrações", fr: "Billets pour les attractions", it: "Biglietti per le attrazioni", de: "Tickets für Sehenswürdigkeiten" },
  insurance: { es: "Seguro de viaje", en: "Travel insurance", pt: "Seguro viagem", fr: "Assurance voyage", it: "Assicurazione di viaggio", de: "Reiseversicherung" },
  transport: { es: "Transporte entre ciudades", en: "Transport between cities", pt: "Transporte entre cidades", fr: "Transport entre villes", it: "Trasporti tra città", de: "Transport zwischen Städten" },
  car_rental: { es: "Renta de auto", en: "Car rental", pt: "Aluguel de carro", fr: "Location de voiture", it: "Noleggio auto", de: "Mietwagen" },
  lodging: { es: "Alojamiento", en: "Accommodation", pt: "Hospedagem", fr: "Hébergement", it: "Alloggio", de: "Unterkunft" },
  visa: { es: "Asesoría de visa", en: "Visa advice", pt: "Assessoria de visto", fr: "Conseil visa", it: "Consulenza visti", de: "Visumberatung" },
  etias: { es: "Trámite ETIAS", en: "ETIAS application", pt: "Solicitação do ETIAS", fr: "Demande ETIAS", it: "Richiesta ETIAS", de: "ETIAS-Antrag" },
};
// REQ-11428
export const categoryTitleIn = (c: CompanionCategory, lang: CartLang): string => CATEGORY[c][lang];
/** REQ-320 / REQ-325 en cada idioma: sin promesa de «completar el día» cuando solo hay viajes de varios días. */
// REQ-11428
export function multiDayTitleIn(cityName: string, lang: CartLang): string {
  const c = cityName.trim();
  const T: Record<CartLang, [(c: string) => string, string]> = {
    es: [(x) => `Circuitos cerca de ${x}`, "Viajes de varios días cerca de tu destino"],
    en: [(x) => `Multi-day tours near ${x}`, "Multi-day trips near your destination"],
    pt: [(x) => `Circuitos perto de ${x}`, "Viagens de vários dias perto do seu destino"],
    fr: [(x) => `Circuits près de ${x}`, "Voyages de plusieurs jours près de votre destination"],
    it: [(x) => `Tour di più giorni vicino a ${x}`, "Viaggi di più giorni vicino alla tua destinazione"],
    de: [(x) => `Rundreisen in der Nähe von ${x}`, "Mehrtägige Reisen in der Nähe Ihres Reiseziels"],
  };
  return c ? T[lang][0](c) : T[lang][1];
}

/** Etiqueta de cada tipo de acción (las de `switch.ts` y `registry.ts`, cerradas por tipo). */
const ACTION: Record<"book" | "deeplink" | "request" | "whatsapp" | "catalog" | "widget", L6> = {
  book: { es: "Reservar", en: "Book", pt: "Reservar", fr: "Réserver", it: "Prenota", de: "Buchen" },
  deeplink: { es: "Ver opciones", en: "See options", pt: "Ver opções", fr: "Voir les options", it: "Vedi le opzioni", de: "Optionen ansehen" },
  request: { es: "Pedir a Travel Puzzle", en: "Ask Travel Puzzle", pt: "Pedir à Travel Puzzle", fr: "Demander à Travel Puzzle", it: "Chiedi a Travel Puzzle", de: "Bei Travel Puzzle anfragen" },
  // REQ-11814
  whatsapp: { es: "Te lo cotiza Mila por WhatsApp", en: "Mila quotes it on WhatsApp", pt: "A Mila faz o orçamento pelo WhatsApp", fr: "Mila vous fait un devis sur WhatsApp", it: "Mila ti fa un preventivo su WhatsApp", de: "Mila erstellt ein Angebot über WhatsApp" },
  catalog: { es: "Ver experiencia", en: "See experience", pt: "Ver experiência", fr: "Voir l’expérience", it: "Vedi esperienza", de: "Erlebnis ansehen" },
  widget: { es: "Buscar traslado", en: "Search transfers", pt: "Buscar traslado", fr: "Rechercher un transfert", it: "Cerca transfer", de: "Transfer suchen" },
};
// REQ-11428
export const actionLabelIn = (kind: keyof typeof ACTION, lang: CartLang): string => ACTION[kind][lang];

/** REQ-108 en cada idioma: quién cobra (misma regla que `chargedByLabel`). */
// REQ-11428
export function chargedByIn(c: Pick<CarouselCard, "action" | "chargedBy">, lang: CartLang): string {
  if (c.action?.kind === "whatsapp") return COPY[lang].advisorQuotes;
  return COPY[lang].bookWith(c.chargedBy);
}

export interface CartCopy {
  eyebrow: string; tripTo: (city: string) => string; firstPiece: string; status: Record<"Confirmada" | "Solicitada", string>;
  addonsTitle: string; addonsLead: string; onRequest: string; from: string; perPerson: string; perGroup: string; askMila: string;
  emptyTitle: string; emptyLead: string; tripTitle: string; seeExperiences: string; addMore: string; startRail: string;
  carouselTitle: string; addTransfer: string; transferPanel: string; close: string; usdPrices: string; byDay: string; remove: string; /** REQ-11811 */ removeError: string; total: string;
  quotes: (n: number) => string; toQuote: string; quotePrice: string; cost0: string; fixedGroup: (label: string) => string; priceTbc: string;
  advisorQuotes: string; bookWith: (who: string) => string;
  /** REQ-11737: pantalla del carrito. */
  edit: string; summary: string;
  /** REQ-11738: gran total y el pago que cobra el operador. */
  approx: string; toUs: string; toOperator: string; secondNote: string; lastPay: string;
  /** REQ-12539: free tour en el viaje. */ freeReserve: string; overlap: string;
  /** REQ-12398: el carrito por pasos. `v` = son viajes de varios días («viajes» en vez de «tours»). */
  chosen: (n: number, v: boolean) => string; progress: (done: number, n: number, v: boolean, second: boolean) => string; allChosen: string; /** REQ-12539: con algún free tour no se habla de pagar cada uno. */ chosenFree: (n: number, v: boolean) => string; allBooked: (n: number, v: boolean) => string;
  /** REQ-12398: la política larga va cerrada en la tarjeta (REQ-060). */ ifCancel: string; seeRules: string;
  startHere: string; nextOne: string; later: string; confirming: string; booked: string; confirmBy: (day: string) => string; seeBooking: string;
  tripDays: (n: number) => string; payCount: (n: number, v: boolean) => string; milaHelp: string; visaFor: (countries: string) => string; backToTrip: string;
}

const COPY: Record<CartLang, CartCopy> = {
  es: {
    eyebrow: "Arma tu viaje", tripTo: (c) => `Tu viaje a ${c}`, firstPiece: "Tu primera pieza", status: { Confirmada: "Confirmada", Solicitada: "Solicitada" },
    addonsTitle: "Adicionales de tu viaje", addonsLead: "Los ofrece el operador de tu viaje. Pídelos y Mila te confirma precio y disponibilidad.",
    onRequest: "A consultar", from: "Desde ", perPerson: "por persona", perGroup: "por grupo", askMila: "Pedirlo con Mila",
    emptyTitle: "Tu viaje empieza con tu primera pieza", emptyLead: "Elige una experiencia y agrégala desde su ficha. Aquí la verás por día, con su precio.",
    tripTitle: "Tu viaje", seeExperiences: "Ver experiencias", addMore: "Agregar más experiencias", startRail: "Experiencias para empezar tu viaje",
    carouselTitle: "Ya tienes tu primera pieza. ¿Armamos las demás?", addTransfer: "Agregar traslado", transferPanel: "Agrega tu traslado", close: "Cerrar", usdPrices: "precios en dólares (USD)",
    byDay: "Tu viaje por día", remove: "Quitar", removeError: "No se pudo quitar. Inténtalo otra vez.", total: "Total",
    quotes: (n) => `${n === 1 ? "1 pieza por cotizar" : `${n} piezas por cotizar`}: Mila te confirma precio y disponibilidad.`,
    toQuote: "Por cotizar", quotePrice: "A cotizar", cost0: "Costo 0", fixedGroup: (l) => `Tarifa fija del grupo: ${l}`, priceTbc: "Precio por confirmar",
    advisorQuotes: "Te lo cotiza Mila, de Travel Puzzle", bookWith: (w) => `Lo reservas con ${w}`,
    edit: "Editar", summary: "Lo que cuesta tu viaje",
    freeReserve: "Sin costo al reservar", overlap: "Ojo: se empalma con otro a la misma hora.",
    approx: "aprox.", toUs: "A Travel Puzzle", toOperator: "Al operador del tour, en euros", secondNote: "El operador cobra en su página, en euros y en ese momento; ahí escribes tu tarjeta.", lastPay: "Falta un pago de tu viaje: es al operador del tour, en euros, y se cobra en este momento en su página.",
    chosenFree: (n, v) => `Elegiste ${n} ${v ? "viajes" : "tours"}. Se reservan uno por uno.`,
    chosen: (n, v) => `Elegiste ${n} ${v ? "viajes" : "tours"}. Se reservan y pagan uno por uno.`,
    progress: (d, n, v, s) => `${d === 1 ? "Ya va" : "Ya van"} ${d} de ${n}. ${s ? `Falta el segundo ${v ? "viaje" : "tour"}.` : n - d === 1 ? `Falta 1 ${v ? "viaje" : "tour"}.` : `Faltan ${n - d} ${v ? "viajes" : "tours"}.`}`,
    allChosen: "Ya elegiste todo. Estamos confirmando tus lugares.", allBooked: (n, v) => `Tus ${n} ${v ? "viajes" : "tours"} están reservados.`,
    ifCancel: "Si cancelas", seeRules: "Ver todas las reglas",
    startHere: "Empieza con este", nextOne: "Sigue este", later: "Después sigue este", confirming: "Confirmando tu lugar", booked: "Reservado", confirmBy: (d) => `Te confirmamos a más tardar el ${d}.`, seeBooking: "Ver mi reserva",
    tripDays: (n) => `Viaje de ${n} días`, payCount: (n, v) => `Son ${n} pagos: uno por cada ${v ? "viaje" : "tour"}.`, milaHelp: "Pedir ayuda a Mila", visaFor: (c) => `Visa y requisitos: ${c}`, backToTrip: "Volver a tu viaje",
  },
  en: {
    eyebrow: "Build your trip", tripTo: (c) => `Your trip to ${c}`, firstPiece: "Your first piece", status: { Confirmada: "Confirmed", Solicitada: "Requested" },
    addonsTitle: "Add-ons for your trip", addonsLead: "Offered by your trip's operator. Ask for them and Mila will confirm price and availability.",
    onRequest: "On request", from: "From ", perPerson: "per person", perGroup: "per group", askMila: "Ask Mila",
    emptyTitle: "Your trip starts with your first piece", emptyLead: "Choose an experience and add it from its page. You'll see it here by day, with its price.",
    tripTitle: "Your trip", seeExperiences: "See experiences", addMore: "Add more experiences", startRail: "Experiences to start your trip",
    carouselTitle: "You have your first piece. Shall we add the rest?", addTransfer: "Add transfer", transferPanel: "Add your transfer", close: "Close", usdPrices: "prices in US dollars (USD)",
    byDay: "Your trip day by day", remove: "Remove", removeError: "We couldn't remove it. Try again.", total: "Total",
    quotes: (n) => `${n === 1 ? "1 piece to be quoted" : `${n} pieces to be quoted`}: Mila will confirm price and availability.`,
    toQuote: "To be quoted", quotePrice: "Quote on request", cost0: "Free", fixedGroup: (l) => `Fixed group rate: ${l}`, priceTbc: "Price to be confirmed",
    advisorQuotes: "Mila from Travel Puzzle will quote it", bookWith: (w) => `You book it with ${w}`,
    edit: "Edit", summary: "What your trip costs",
    freeReserve: "Free to book", overlap: "Heads up: it overlaps with another one at the same time.",
    approx: "approx.", toUs: "To Travel Puzzle", toOperator: "To the tour operator, in euros", secondNote: "The operator charges on its own page, in euros and right then; you enter your card there.", lastPay: "One payment left for your trip: it goes to the tour operator, in euros, and is charged right now on their page.",
    chosenFree: (n, v) => `You chose ${n} ${v ? "trips" : "tours"}. You book them one at a time.`,
    chosen: (n, v) => `You chose ${n} ${v ? "trips" : "tours"}. You book and pay for them one at a time.`,
    progress: (d, n, v, s) => `${d} of ${n} done. ${s ? `The second ${v ? "trip" : "tour"} is left.` : n - d === 1 ? `1 ${v ? "trip" : "tour"} left.` : `${n - d} ${v ? "trips" : "tours"} left.`}`,
    allChosen: "You have chosen everything. We are confirming your spots.", allBooked: (n, v) => `Your ${n} ${v ? "trips" : "tours"} are booked.`,
    ifCancel: "If you cancel", seeRules: "See all the rules",
    startHere: "Start with this one", nextOne: "This one is next", later: "Then this one", confirming: "Confirming your spot", booked: "Booked", confirmBy: (d) => `We will confirm by ${d}.`, seeBooking: "See my booking",
    tripDays: (n) => `${n}-day trip`, payCount: (n, v) => `${n} payments: one for each ${v ? "trip" : "tour"}.`, milaHelp: "Ask Mila for help", visaFor: (c) => `Visa and entry requirements: ${c}`, backToTrip: "Back to your trip",
  },
  pt: {
    eyebrow: "Monte sua viagem", tripTo: (c) => `Sua viagem a ${c}`, firstPiece: "Sua primeira peça", status: { Confirmada: "Confirmada", Solicitada: "Solicitada" },
    addonsTitle: "Adicionais da sua viagem", addonsLead: "São oferecidos pelo operador da sua viagem. Peça e a Mila confirma preço e disponibilidade.",
    onRequest: "Sob consulta", from: "A partir de ", perPerson: "por pessoa", perGroup: "por grupo", askMila: "Pedir à Mila",
    emptyTitle: "Sua viagem começa com sua primeira peça", emptyLead: "Escolha uma experiência e adicione-a na página dela. Aqui você a verá por dia, com o preço.",
    tripTitle: "Sua viagem", seeExperiences: "Ver experiências", addMore: "Adicionar mais experiências", startRail: "Experiências para começar sua viagem",
    carouselTitle: "Você já tem sua primeira peça. Vamos montar as outras?", addTransfer: "Adicionar traslado", transferPanel: "Adicione seu traslado", close: "Fechar", usdPrices: "preços em dólares (USD)",
    byDay: "Sua viagem dia a dia", remove: "Remover", removeError: "Não foi possível remover. Tente de novo.", total: "Total",
    quotes: (n) => `${n === 1 ? "1 peça a orçar" : `${n} peças a orçar`}: a Mila confirma preço e disponibilidade.`,
    toQuote: "A orçar", quotePrice: "Sob orçamento", cost0: "Grátis", fixedGroup: (l) => `Tarifa fixa do grupo: ${l}`, priceTbc: "Preço a confirmar",
    advisorQuotes: "A Mila, da Travel Puzzle, faz o orçamento", bookWith: (w) => `Você reserva com ${w}`,
    edit: "Editar", summary: "Quanto custa sua viagem",
    freeReserve: "Reserva sem custo", overlap: "Atenção: coincide com outro no mesmo horário.",
    approx: "aprox.", toUs: "À Travel Puzzle", toOperator: "Ao operador do tour, em euros", secondNote: "O operador cobra na página dele, em euros e na hora; é lá que você digita seu cartão.", lastPay: "Falta um pagamento da sua viagem: é ao operador do tour, em euros, e é cobrado agora na página dele.",
    chosenFree: (n, v) => `Você escolheu ${n} ${v ? "viagens" : "tours"}. As reservas são feitas uma de cada vez.`,
    chosen: (n, v) => `Você escolheu ${n} ${v ? "viagens" : "tours"}. A reserva e o pagamento são ${v ? "uma por uma" : "um por um"}.`,
    progress: (d, n, v, s) => `${d === 1 ? "Já foi" : "Já foram"} ${d} de ${n}. ${s ? `Falta ${v ? "a segunda viagem" : "o segundo tour"}.` : n - d === 1 ? `Falta 1 ${v ? "viagem" : "tour"}.` : `Faltam ${n - d} ${v ? "viagens" : "tours"}.`}`,
    allChosen: "Você já escolheu tudo. Estamos confirmando seus lugares.", allBooked: (n, v) => v ? `Suas ${n} viagens estão reservadas.` : `Seus ${n} tours estão reservados.`,
    ifCancel: "Se você cancelar", seeRules: "Ver todas as regras",
    startHere: "Comece por aqui", nextOne: "Agora é a vez deste", later: "Depois vem este", confirming: "Confirmando seu lugar", booked: "Reservado", confirmBy: (d) => `Confirmamos até ${d}.`, seeBooking: "Ver minha reserva",
    tripDays: (n) => `Viagem de ${n} dias`, payCount: (n, v) => `São ${n} pagamentos: um para cada ${v ? "viagem" : "tour"}.`, milaHelp: "Pedir ajuda à Mila", visaFor: (c) => `Visto e requisitos: ${c}`, backToTrip: "Voltar à sua viagem",
  },
  fr: {
    eyebrow: "Composez votre voyage", tripTo: (c) => `Votre voyage à ${c}`, firstPiece: "Votre première pièce", status: { Confirmada: "Confirmée", Solicitada: "Demandée" },
    addonsTitle: "Suppléments de votre voyage", addonsLead: "Proposés par l’opérateur de votre voyage. Demandez-les et Mila vous confirme le prix et la disponibilité.",
    onRequest: "Sur demande", from: "À partir de ", perPerson: "par personne", perGroup: "par groupe", askMila: "Demander à Mila",
    emptyTitle: "Votre voyage commence par votre première pièce", emptyLead: "Choisissez une expérience et ajoutez-la depuis sa page. Vous la verrez ici par jour, avec son prix.",
    tripTitle: "Votre voyage", seeExperiences: "Voir les expériences", addMore: "Ajouter d’autres expériences", startRail: "Des expériences pour commencer votre voyage",
    carouselTitle: "Vous avez votre première pièce. On compose la suite ?", addTransfer: "Ajouter un transfert", transferPanel: "Ajoutez votre transfert", close: "Fermer", usdPrices: "prix en dollars américains (USD)",
    byDay: "Votre voyage jour par jour", remove: "Retirer", removeError: "Impossible de le retirer. Réessayez.", total: "Total",
    quotes: (n) => `${n === 1 ? "1 pièce à chiffrer" : `${n} pièces à chiffrer`} : Mila vous confirme le prix et la disponibilité.`,
    toQuote: "À chiffrer", quotePrice: "Sur devis", cost0: "Gratuit", fixedGroup: (l) => `Tarif fixe du groupe : ${l}`, priceTbc: "Prix à confirmer",
    advisorQuotes: "Mila, de Travel Puzzle, vous fait un devis", bookWith: (w) => `Vous réservez avec ${w}`,
    edit: "Modifier", summary: "Le prix de votre voyage",
    freeReserve: "Réservation sans frais", overlap: "Attention : il chevauche une autre visite à la même heure.",
    approx: "env.", toUs: "À Travel Puzzle", toOperator: "À l’opérateur de la visite, en euros", secondNote: "L’opérateur débite sur sa page, en euros et à ce moment-là ; vous y saisissez votre carte.", lastPay: "Il reste un paiement pour votre voyage : il va à l’opérateur de la visite, en euros, et est débité maintenant sur sa page.",
    chosenFree: (n, v) => `Vous avez choisi ${n} ${v ? "voyages" : "visites"}. La réservation se fait séparément pour chaque choix.`,
    chosen: (n, v) => `Vous avez choisi ${n} ${v ? "voyages" : "visites"}. Vous ${v ? "les réservez et les payez un par un" : "les réservez et les payez une par une"}.`,
    progress: (d, n, v, s) => `${d} sur ${n}, c’est fait. ${s ? `Il reste ${v ? "le second voyage" : "la seconde visite"}.` : `Il reste ${n - d} ${v ? "voyage" : "visite"}${n - d === 1 ? "" : "s"}.`}`,
    allChosen: "Vous avez tout choisi. Nous confirmons vos places.", allBooked: (n, v) => `Vos ${n} ${v ? "voyages sont réservés" : "visites sont réservées"}.`,
    ifCancel: "Si vous annulez", seeRules: "Voir toutes les règles",
    startHere: "Commencez par ici", nextOne: "Étape suivante", later: "Ensuite", confirming: "Nous confirmons votre place", booked: "Réservé", confirmBy: (d) => `Nous vous confirmons au plus tard le ${d}.`, seeBooking: "Voir ma réservation",
    tripDays: (n) => `Voyage de ${n} jours`, payCount: (n, v) => `${n} paiements : un par ${v ? "voyage" : "visite"}.`, milaHelp: "Demander de l’aide à Mila", visaFor: (c) => `Visa et conditions d’entrée : ${c}`, backToTrip: "Revenir à votre voyage",
  },
  it: {
    eyebrow: "Componi il tuo viaggio", tripTo: (c) => `Il tuo viaggio a ${c}`, firstPiece: "Il tuo primo pezzo", status: { Confirmada: "Confermata", Solicitada: "Richiesta" },
    addonsTitle: "Extra del tuo viaggio", addonsLead: "Li offre l’operatore del tuo viaggio. Richiedili e Mila ti conferma prezzo e disponibilità.",
    onRequest: "Su richiesta", from: "Da ", perPerson: "a persona", perGroup: "a gruppo", askMila: "Chiedilo a Mila",
    emptyTitle: "Il tuo viaggio inizia dal primo pezzo", emptyLead: "Scegli un'esperienza e aggiungila dalla sua pagina. La vedrai qui per giorno, con il prezzo.",
    tripTitle: "Il tuo viaggio", seeExperiences: "Vedi esperienze", addMore: "Aggiungi altre esperienze", startRail: "Esperienze per iniziare il tuo viaggio",
    carouselTitle: "Hai già il primo pezzo. Componiamo gli altri?", addTransfer: "Aggiungi transfer", transferPanel: "Aggiungi il tuo transfer", close: "Chiudi", usdPrices: "prezzi in dollari (USD)",
    byDay: "Il tuo viaggio giorno per giorno", remove: "Rimuovi", removeError: "Non è stato possibile rimuoverlo. Riprova.", total: "Totale",
    quotes: (n) => `${n === 1 ? "1 pezzo da quotare" : `${n} pezzi da quotare`}: Mila ti conferma prezzo e disponibilità.`,
    toQuote: "Da quotare", quotePrice: "Su preventivo", cost0: "Gratis", fixedGroup: (l) => `Tariffa fissa del gruppo: ${l}`, priceTbc: "Prezzo da confermare",
    advisorQuotes: "Mila, di Travel Puzzle, ti fa un preventivo", bookWith: (w) => `Lo prenoti con ${w}`,
    edit: "Modifica", summary: "Quanto costa il tuo viaggio",
    freeReserve: "Prenotazione senza costi", overlap: "Attenzione: si sovrappone a un altro alla stessa ora.",
    approx: "circa", toUs: "A Travel Puzzle", toOperator: "All’operatore del tour, in euro", secondNote: "L’operatore addebita sulla sua pagina, in euro e in quel momento; lì inserisci la carta.", lastPay: "Manca un pagamento del tuo viaggio: va all’operatore del tour, in euro, e viene addebitato ora sulla sua pagina.",
    chosenFree: (n, v) => `Hai scelto ${n} ${v ? "viaggi" : "tour"}. Si prenotano uno alla volta.`,
    chosen: (n, v) => `Hai scelto ${n} ${v ? "viaggi" : "tour"}. Si prenotano e si pagano uno alla volta.`,
    progress: (d, n, v, s) => `Fatto ${d} di ${n}. ${s ? `Manca il secondo ${v ? "viaggio" : "tour"}.` : n - d === 1 ? `Manca 1 ${v ? "viaggio" : "tour"}.` : `Mancano ${n - d} ${v ? "viaggi" : "tour"}.`}`,
    allChosen: "Hai già scelto tutto. Stiamo confermando i tuoi posti.", allBooked: (n, v) => `I tuoi ${n} ${v ? "viaggi" : "tour"} sono prenotati.`,
    ifCancel: "Se cancelli", seeRules: "Vedi tutte le regole",
    startHere: "Inizia da questo", nextOne: "Ora tocca a questo", later: "Poi viene questo", confirming: "Stiamo confermando il tuo posto", booked: "Prenotato", confirmBy: (d) => `Ti confermiamo entro ${d}.`, seeBooking: "Vedi la mia prenotazione",
    tripDays: (n) => `Viaggio di ${n} giorni`, payCount: (n, v) => `Sono ${n} pagamenti: uno per ogni ${v ? "viaggio" : "tour"}.`, milaHelp: "Chiedi aiuto a Mila", visaFor: (c) => `Visto e requisiti d’ingresso: ${c}`, backToTrip: "Torna al tuo viaggio",
  },
  de: {
    eyebrow: "Stellen Sie Ihre Reise zusammen", tripTo: (c) => `Ihre Reise nach ${c}`, firstPiece: "Ihr erstes Puzzleteil", status: { Confirmada: "Bestätigt", Solicitada: "Angefragt" },
    addonsTitle: "Extras für Ihre Reise", addonsLead: "Angeboten vom Veranstalter Ihrer Reise. Fragen Sie sie an, und Mila bestätigt Preis und Verfügbarkeit.",
    onRequest: "Auf Anfrage", from: "Ab ", perPerson: "pro Person", perGroup: "pro Gruppe", askMila: "Bei Mila anfragen",
    emptyTitle: "Ihre Reise beginnt mit dem ersten Puzzleteil", emptyLead: "Wählen Sie ein Erlebnis und fügen Sie es auf seiner Seite hinzu. Hier sehen Sie es nach Tagen, mit Preis.",
    tripTitle: "Ihre Reise", seeExperiences: "Erlebnisse ansehen", addMore: "Weitere Erlebnisse hinzufügen", startRail: "Erlebnisse für den Start Ihrer Reise",
    carouselTitle: "Ihr erstes Puzzleteil steht. Planen wir den Rest?", addTransfer: "Transfer hinzufügen", transferPanel: "Transfer hinzufügen", close: "Schließen", usdPrices: "Preise in US-Dollar (USD)",
    byDay: "Ihre Reise Tag für Tag", remove: "Entfernen", removeError: "Entfernen hat nicht geklappt. Versuchen Sie es noch einmal.", total: "Gesamt",
    quotes: (n) => `${n === 1 ? "1 Teil noch anzufragen" : `${n} Teile noch anzufragen`}: Mila bestätigt Preis und Verfügbarkeit.`,
    toQuote: "Preis auf Anfrage", quotePrice: "Auf Anfrage", cost0: "Kostenlos", fixedGroup: (l) => `Festpreis für die Gruppe: ${l}`, priceTbc: "Preis wird bestätigt",
    advisorQuotes: "Mila von Travel Puzzle erstellt ein Angebot", bookWith: (w) => `Sie buchen bei ${w}`,
    edit: "Bearbeiten", summary: "Was Ihre Reise kostet",
    freeReserve: "Kostenlos reservierbar", overlap: "Achtung: überschneidet sich mit einer anderen zur selben Zeit.",
    approx: "ca.", toUs: "An Travel Puzzle", toOperator: "An den Touranbieter, in Euro", secondNote: "Der Anbieter bucht auf seiner Seite ab, in Euro und sofort; dort geben Sie Ihre Karte ein.", lastPay: "Eine Zahlung für Ihre Reise fehlt noch: Sie geht an den Touranbieter, in Euro, und wird jetzt auf dessen Seite abgebucht.",
    chosenFree: (n, v) => `Sie haben ${n} ${v ? "Reisen" : "Touren"} gewählt. Sie buchen eine nach der anderen.`,
    chosen: (n, v) => `Sie haben ${n} ${v ? "Reisen" : "Touren"} gewählt. Sie buchen und bezahlen eine nach der anderen.`,
    progress: (d, n, v, s) => `${d} von ${n} erledigt. ${s ? `Es fehlt noch die zweite ${v ? "Reise" : "Tour"}.` : n - d === 1 ? `Es fehlt noch 1 ${v ? "Reise" : "Tour"}.` : `Es fehlen noch ${n - d} ${v ? "Reisen" : "Touren"}.`}`,
    allChosen: "Sie haben alles gewählt. Wir bestätigen gerade Ihre Plätze.", allBooked: (n, v) => `Ihre ${n} ${v ? "Reisen" : "Touren"} sind gebucht.`,
    ifCancel: "Wenn Sie stornieren", seeRules: "Alle Regeln ansehen",
    startHere: "Hiermit beginnen", nextOne: "Als Nächstes", later: "Danach", confirming: "Wir bestätigen Ihren Platz", booked: "Gebucht", confirmBy: (d) => `Wir bestätigen spätestens am ${d}.`, seeBooking: "Meine Buchung ansehen",
    tripDays: (n) => `${n}-tägige Reise`, payCount: (n, v) => `${n} Zahlungen: eine pro ${v ? "Reise" : "Tour"}.`, milaHelp: "Mila um Hilfe bitten", visaFor: (c) => `Visum und Einreise: ${c}`, backToTrip: "Zurück zu Ihrer Reise",
  },
};
// REQ-11428
export const cartCopy = (lang: string | null | undefined): CartCopy => COPY[cartLang(lang)];

/**
 * Tarjetas del carrusel en el idioma de la página: título por categoría (o «varios días» si todas lo son), quién cobra,
 * la etiqueta del botón por tipo de acción y «A cotizar». En español devuelve las mismas tarjetas.
 */
// REQ-11428
export function localizeCards(cards: readonly CarouselCard[], lang: CartLang, cityName: string): CarouselCard[] {
  if (lang === "es") return [...cards];
  const c = COPY[lang];
  return cards.map((card) => {
    const multi = (card.experiences?.length ?? 0) > 0 && card.experiences!.every((e) => e.multiDay);
    const action = card.action ? ({ ...card.action, label: actionLabelIn(card.action.kind, lang) } as unknown as CarouselCard["action"]) : card.action;
    return {
      ...card,
      title: multi ? multiDayTitleIn(cityName, lang) : categoryTitleIn(card.category, lang),
      chargedByLabel: chargedByIn(card, lang),
      action,
      ...(card.priceLabel ? { priceLabel: c.quotePrice } : {}),
    };
  });
}
