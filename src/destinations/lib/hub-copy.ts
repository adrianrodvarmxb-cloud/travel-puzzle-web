/**
 * REQ-665 (Gate 3, Ola 2): textos de servidor de los hubs y fichas de /destinos por idioma. Puro.
 * Son las mismas plantillas que ya existían en español (sitelinks-google), traducidas; no agregan texto nuevo
 * (FREETOUR C2). pt/fr/it/de: traducción propia (REQ-11427 REQ-11528); esas versiones siguen con noindex (INDEXABLE_LOCALES, REQ-662).
 * Español = exactamente el texto de antes (los tests de REQ-099/100 siguen igual).
 */
import { SITE_META } from "@/seo/lib/meta";
import { PRIMERA_PIEZA_LABEL } from "@/tours/lib/menu";
import { FREE_PUZZLE_LABEL } from "@/tours/lib/pieza-libre";

const BRAND = SITE_META.name;
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
/** REQ-11015: une solo las partes con conteo > 0 («0 free tours y 54 tours» → «54 tours»). */
const counts = (parts: [number, string][], and: string) => parts.filter(([n]) => n > 0).map(([, t]) => t).join(` ${and} `);

export interface HubCopy {
  home: string;
  destinos: string;
  /** REQ-11758: título en Google; empieza con el nombre del menú (REQ-174, sitelinks) y dice qué hay. */
  destinosTitle: string;
  destinosEyebrow: string;
  countryEyebrow: string;
  destinosIntro: string;
  destinosEmpty: [string, string, string];
  destinosDescription: (where: string | null) => string;
  countryIntro: (country: string) => string;
  countryDescription: (cities: string, more: boolean, country: string) => string;
  countryList: (country: string) => string;
  cityCount: (n: number) => string;
  countryCityTours: (free: number, tours: number) => string;
  cityList: (city: string) => string;
  freeToursCityTitle: (city: string) => string;
  /** REQ-11758: ciudad con tours con costo y free tours; lo que tiene costo va primero. */
  mixedCityTitle: (city: string) => string;
  /** REQ-11015: ciudad sin free tours (gate 4 del PO, 4-12-2026). */
  cityToursTitle: (city: string) => string;
  cityDescription: (free: number, tours: number, city: string, country: string) => string;
  cityFreeIntro: (city: string, free: number, tours: number) => string;
  freeSection: string;
  freeSubtitle: string;
  /** REQ-1329: encabezado y primera línea de la sección de free tours (EN: «Free Puzzle: free walking tours in …»). */
  freeHeading: (city: string) => string;
  freeLead: string;
  toursSection: string;
  toursSubtitle: string;
  transfersSection: string;
  transfersSubtitle: string;
  guide: (city: string) => string;
  faqTitle: string;
  faq: (city: string, free: number, tours: number) => { q: string; a: string }[];
  tourTitle: (title: string, city: string, isFreeTour: boolean) => string;
  tourDescription: (isFreeTour: boolean, city: string, notice: string | null) => string;
  and: string;
  featured: string;
}

const ES: HubCopy = {
  home: "Inicio",
  destinos: "Destinos",
  destinosTitle: "Destinos: viajes y tours desde México",
  destinosEyebrow: "Destinos",
  countryEyebrow: "Destino",
  destinosIntro: "¿A dónde quieres ir? Elige tu ciudad, compara tours con el precio en pesos a la vista y arma tu viaje con Mila, nuestra asistente con IA.", // REQ-11218 REQ-11758
  destinosEmpty: ["Pronto verás aquí los destinos. Mientras, ", "busca tu experiencia", "."],
  destinosDescription: (where) => `Compara tours, traslados y free tours en ${where ?? "todo el mundo"}, con el precio en pesos a la vista y la ayuda de Mila, asistente con IA, por WhatsApp.`,
  countryIntro: (country) => `Elige tu ciudad en ${country} y compara tours y free tours con guías locales.`,
  countryDescription: (cities, more, country) => `Tours y free tours en ${cities}${more ? " y más ciudades" : ""} de ${country}, con el precio en pesos a la vista y la ayuda de Mila, asistente con IA, por WhatsApp.`,
  countryList: (country) => `Destinos en ${country}`,
  cityCount: (n) => `${n} ${n === 1 ? "ciudad" : "ciudades"}`,
  countryCityTours: (free, tours) => `${tours} tours · ${free} free tours`,
  cityList: (city) => `Experiencias en ${city}`,
  freeToursCityTitle: (city) => `Free tours en ${city.trim()}: tú decides cuánto vale | ${BRAND}`,
  mixedCityTitle: (city) => `Tours en ${city.trim()}: excursiones y free tours | ${BRAND}`,
  cityToursTitle: (city) => `Qué hacer en ${city.trim()}: tours y excursiones | ${BRAND}`, // REQ-11015
  cityDescription: (free, tours, city, country) => `Compara ${counts([[tours, plural(tours, "tour", "tours")], [free, plural(free, "free tour", "free tours")]], "y")} en ${city}, ${country}, con el precio en pesos a la vista. Reserva en línea o con Mila, asistente con IA, por WhatsApp.`, // REQ-11015
  cityFreeIntro: (city, free, tours) => `${counts([[tours, plural(tours, "tour", "tours")], [free, `${free} en Pieza libre`]], "y")} con guías locales en ${city}.`, // REQ-11015
  freeSection: `Pieza libre (${PRIMERA_PIEZA_LABEL})`,
  freeSubtitle: "Reservas sin pagar; al final le das al guía lo que consideres justo.",
  freeHeading: () => `Pieza libre (${PRIMERA_PIEZA_LABEL})`, // REQ-1329: en español, igual que hoy
  freeLead: "Reservas sin pagar; al final le das al guía lo que consideres justo.",
  toursSection: "Tours",
  toursSubtitle: "Tours con precio y viajes de Travel Puzzle.",
  transfersSection: "Traslados",
  transfersSubtitle: "Cada tarjeta dice quién lo cobra.",
  guide: (city) => `Guía de ${city}`,
  faqTitle: "Preguntas frecuentes",
  faq: (city, free, tours) => [
    ...(free ? [{ q: `¿Qué es un free tour en ${city}?`, a: "Es un recorrido con un guía local que reservas sin pagar; al final le das al guía lo que consideres justo. Es una buena forma de ubicarte en tu primer día." }] : []),
    { q: `¿Cuántas experiencias hay en ${city}?`, a: `Hoy puedes elegir entre ${counts([[tours, plural(tours, "tour", "tours")], [free, plural(free, "free tour", "free tours")]], "y")} en ${city}. Cada uno muestra su precio, su duración y qué incluye antes de reservar.` },
    {
      q: "¿Puedo cancelar mi reserva?",
      a: "Sí. Cada tour con costo tiene su propio plazo: lo ves en su ficha antes de reservar. Un free tour se cancela sin costo; si tu grupo paga tarifa fija, tienes reembolso hasta 24 h antes.",
    },
    { q: "¿Me ayudan con el resto del viaje?", a: "Sí. Nos cuentas qué fechas tienes y qué te gusta, y Mila, nuestra asistente con IA, te ayuda por WhatsApp a sumar traslados y otras experiencias." },
  ],
  tourTitle: (title, city, isFreeTour) => `${title.trim()} – ${isFreeTour ? "Free tour" : "Tour"} en ${city.trim()} | ${BRAND}`,
  tourDescription: (isFreeTour, city, notice) => `${isFreeTour ? "Free tour" : "Tour"} en ${city} con un guía local. ${notice ?? ""}`,
  and: "y",
  featured: "Actividades destacadas",
};

const EN: HubCopy = {
  home: "Home",
  destinos: "Destinations",
  destinosTitle: "Destinations: tours and trips worldwide",
  destinosEyebrow: "Destinations",
  countryEyebrow: "Destination",
  destinosIntro: "Choose your country and city: tours, transfers and free tours with local guides.", // REQ-11218
  destinosEmpty: ["Destinations will appear here soon. Meanwhile, ", "find your experience", "."],
  destinosDescription: (where) => `Experiences, transfers and free tours in ${where ?? "the whole world"}, with local guides and help from Mila, our AI assistant, on WhatsApp.`,
  countryIntro: (country) => `Cities in ${country} with tours and free tours with local guides.`,
  countryDescription: (cities, more, country) => `Tours and free tours in ${cities}${more ? " and more cities" : ""} in ${country}, with local guides.`,
  countryList: (country) => `Destinations in ${country}`,
  cityCount: (n) => `${n} ${n === 1 ? "city" : "cities"}`,
  countryCityTours: (free, tours) => `${tours} tours · ${free} free tours`,
  cityList: (city) => `Experiences in ${city}`,
  freeToursCityTitle: (city) => `Free tours in ${city.trim()}: you decide what it's worth | ${BRAND}`,
  mixedCityTitle: (city) => `Tours in ${city.trim()}: day trips and free tours | ${BRAND}`,
  cityToursTitle: (city) => `Things to do in ${city.trim()}: tours and excursions | ${BRAND}`, // REQ-11015
  cityDescription: (free, tours, city, country) => `${counts([[tours, plural(tours, "tour", "tours")], [free, plural(free, "free tour", "free tours")]], "and")} in ${city}, ${country}, with local guides. Book online or with Mila, our AI assistant, on WhatsApp.`, // REQ-11015
  // REQ-1103 (PO 7-11 06:06, reemplaza REQ-1102): en inglés la categoría es «Free Puzzle»; «La Primera Pieza» no cambia.
  cityFreeIntro: (city, free, tours) => `${counts([[tours, plural(tours, "tour", "tours")], [free, `${free} in ${FREE_PUZZLE_LABEL}`]], "and")} with local guides in ${city}.`, // REQ-11015
  freeSection: `${FREE_PUZZLE_LABEL} (${PRIMERA_PIEZA_LABEL})`,
  freeSubtitle: "Booking is free; at the end you give the guide what you think is fair.",
  // REQ-1329 (PO 7-11 15:29): texto propio; la última frase es obligatoria (D2: un grupo grande puede pagar tarifa fija).
  freeHeading: (city) => `${FREE_PUZZLE_LABEL}: free walking tours in ${city.trim()}`,
  freeLead: `${FREE_PUZZLE_LABEL} is our collection of free tours: book for free and tip your guide what you think is fair. Large groups may have a fixed rate.`,
  toursSection: "Tours",
  toursSubtitle: "Priced tours and Travel Puzzle trips.",
  transfersSection: "Transfers",
  transfersSubtitle: "Each card says who charges for it.",
  guide: (city) => `${city} guide`,
  faqTitle: "Frequently asked questions",
  faq: (city, free, tours) => [
    ...(free ? [{ q: `What is a free tour in ${city}?`, a: "It is a walk with a local guide where booking is free; at the end you give the guide what you think is fair." }] : []),
    { q: `How many experiences are there in ${city}?`, a: `Today there are ${plural(tours, "tour", "tours")} and ${plural(free, "free tour", "free tours")} in ${city} on Travel Puzzle.` },
    {
      q: "Can I cancel my booking?",
      a: "Free tours can be cancelled for free at any time; if your group pays a fixed rate, cancellation with a refund is up to 24 h before. Each paid tour has its own cancellation deadline, shown on its page before you book.",
    },
    { q: "Can you help me with the rest of the trip?", a: "Yes. Mila, our AI assistant, helps you on WhatsApp with transfers and other experiences." },
  ],
  tourTitle: (title, city, isFreeTour) => `${title.trim()} – ${isFreeTour ? "Free tour" : "Tour"} in ${city.trim()} | ${BRAND}`,
  tourDescription: (isFreeTour, city, notice) => `${isFreeTour ? "Free tour" : "Tour"} in ${city} with a local guide. ${notice ?? ""}`,
  and: "and",
  featured: "Featured activities",
};

/**
 * REQ-11427 REQ-11528: pt, fr, it y de con su propia traducción (antes caían al inglés). Son las mismas plantillas del español
 * y el inglés, sin texto nuevo (FREETOUR C2); la categoría es «Free Puzzle» como en inglés (REQ-1103) y la colección
 * se queda «La Primera Pieza» (REQ-3488). La última frase de `freeLead` (tarifa fija de grupos grandes, D2) va en todos.
 */
const PT: HubCopy = {
  home: "Início",
  destinos: "Destinos",
  destinosTitle: "Destinos: viagens e passeios",
  destinosEyebrow: "Destinos",
  countryEyebrow: "Destino",
  destinosIntro: "Escolha seu país e sua cidade: tours, traslados e free tours com guias locais.",
  destinosEmpty: ["Em breve você verá os destinos aqui. Enquanto isso, ", "busque sua experiência", "."],
  destinosDescription: (where) => `Experiências, traslados e free tours em ${where ?? "todo o mundo"}, com guias locais e a ajuda da Mila, assistente com IA, pelo WhatsApp.`,
  countryIntro: (country) => `Cidades de ${country} com tours e free tours com guias locais.`,
  countryDescription: (cities, more, country) => `Tours e free tours em ${cities}${more ? " e mais cidades" : ""} de ${country}, com guias locais.`,
  countryList: (country) => `Destinos em ${country}`,
  cityCount: (n) => `${n} ${n === 1 ? "cidade" : "cidades"}`,
  countryCityTours: (free, tours) => `${tours} tours · ${free} free tours`,
  cityList: (city) => `Experiências em ${city}`,
  freeToursCityTitle: (city) => `Free tours em ${city.trim()}: você decide quanto vale | ${BRAND}`,
  mixedCityTitle: (city) => `Passeios em ${city.trim()}: excursões e free tours | ${BRAND}`,
  cityToursTitle: (city) => `O que fazer em ${city.trim()}: tours e excursões | ${BRAND}`,
  cityDescription: (free, tours, city, country) => `${counts([[tours, plural(tours, "tour", "tours")], [free, plural(free, "free tour", "free tours")]], "e")} em ${city}, ${country}, com guias locais. Reserve on-line ou com a Mila, assistente com IA, pelo WhatsApp.`,
  cityFreeIntro: (city, free, tours) => `${counts([[tours, plural(tours, "tour", "tours")], [free, `${free} em ${FREE_PUZZLE_LABEL}`]], "e")} com guias locais em ${city}.`,
  freeSection: `${FREE_PUZZLE_LABEL} (${PRIMERA_PIEZA_LABEL})`,
  freeSubtitle: "Reservar é grátis; no final você dá ao guia o que achar justo.",
  freeHeading: (city) => `${FREE_PUZZLE_LABEL}: free walking tours em ${city.trim()}`,
  freeLead: `${FREE_PUZZLE_LABEL} é a nossa coleção de free tours: reserve grátis e dê ao guia a gorjeta que achar justa. Grupos grandes podem ter uma tarifa fixa.`,
  toursSection: "Tours",
  toursSubtitle: "Tours com preço e viagens da Travel Puzzle.",
  transfersSection: "Traslados",
  transfersSubtitle: "Cada cartão diz quem faz a cobrança.",
  guide: (city) => `Guia de ${city}`,
  faqTitle: "Perguntas frequentes",
  faq: (city, free, tours) => [
    ...(free ? [{ q: `O que é um free tour em ${city}?`, a: "É um passeio com um guia local em que reservar é grátis; no final você dá ao guia o que achar justo." }] : []),
    { q: `Quantas experiências há em ${city}?`, a: `Hoje há ${plural(tours, "tour", "tours")} e ${plural(free, "free tour", "free tours")} em ${city} na Travel Puzzle.` },
    {
      q: "Posso cancelar minha reserva?",
      a: "Os free tours podem ser cancelados grátis a qualquer momento; se o seu grupo paga tarifa fixa, o cancelamento com reembolso é até 24 h antes. Cada tour pago tem o seu próprio prazo, que aparece na página dele antes da reserva.",
    },
    { q: "Vocês me ajudam com o resto da viagem?", a: "Sim. A Mila, nossa assistente com IA, ajuda você pelo WhatsApp com traslados e outras experiências." },
  ],
  tourTitle: (title, city, isFreeTour) => `${title.trim()} – ${isFreeTour ? "Free tour" : "Tour"} em ${city.trim()} | ${BRAND}`,
  tourDescription: (isFreeTour, city, notice) => `${isFreeTour ? "Free tour" : "Tour"} em ${city} com um guia local. ${notice ?? ""}`,
  and: "e",
  featured: "Atividades em destaque",
};

const FR: HubCopy = {
  home: "Accueil",
  destinos: "Destinations",
  destinosTitle: "Destinations : voyages et visites",
  destinosEyebrow: "Destinations",
  countryEyebrow: "Destination",
  destinosIntro: "Choisissez votre pays et votre ville : visites, transferts et free tours avec des guides locaux.",
  destinosEmpty: ["Les destinations apparaîtront bientôt ici. En attendant, ", "trouvez votre expérience", "."],
  destinosDescription: (where) => `Expériences, transferts et free tours ${where ? `à ${where}` : "dans le monde entier"}, avec des guides locaux et l’aide de Mila, assistante IA, sur WhatsApp.`,
  countryIntro: (country) => `Villes de ${country} avec des visites et des free tours avec des guides locaux.`,
  countryDescription: (cities, more, country) => `Visites et free tours à ${cities}${more ? " et dans d’autres villes" : ""} (${country}), avec des guides locaux.`,
  countryList: (country) => `Destinations : ${country}`,
  cityCount: (n) => `${n} ${n === 1 ? "ville" : "villes"}`,
  countryCityTours: (free, tours) => `${tours} visites · ${free} free tours`,
  cityList: (city) => `Expériences à ${city}`,
  freeToursCityTitle: (city) => `Free tours à ${city.trim()} : c’est vous qui décidez du prix | ${BRAND}`,
  mixedCityTitle: (city) => `Visites à ${city.trim()} : excursions et free tours | ${BRAND}`,
  cityToursTitle: (city) => `Que faire à ${city.trim()} : visites et excursions | ${BRAND}`,
  cityDescription: (free, tours, city, country) => `${counts([[tours, plural(tours, "visite", "visites")], [free, plural(free, "free tour", "free tours")]], "et")} à ${city} (${country}), avec des guides locaux. Réservez en ligne ou avec Mila, assistante IA, sur WhatsApp.`,
  cityFreeIntro: (city, free, tours) => `${counts([[tours, plural(tours, "visite", "visites")], [free, `${free} dans ${FREE_PUZZLE_LABEL}`]], "et")} avec des guides locaux à ${city}.`,
  freeSection: `${FREE_PUZZLE_LABEL} (${PRIMERA_PIEZA_LABEL})`,
  freeSubtitle: "La réservation est gratuite ; à la fin, vous donnez au guide ce qui vous semble juste.",
  freeHeading: (city) => `${FREE_PUZZLE_LABEL} : free walking tours à ${city.trim()}`,
  freeLead: `${FREE_PUZZLE_LABEL} est notre collection de free tours : réservez gratuitement et donnez au guide le pourboire qui vous semble juste. Les grands groupes peuvent avoir un tarif fixe.`,
  toursSection: "Visites",
  toursSubtitle: "Visites payantes et voyages Travel Puzzle.",
  transfersSection: "Transferts",
  transfersSubtitle: "Chaque carte indique qui encaisse le paiement.",
  guide: (city) => `Guide de ${city}`,
  faqTitle: "Questions fréquentes",
  faq: (city, free, tours) => [
    ...(free ? [{ q: `Qu’est-ce qu’un free tour à ${city} ?`, a: "C’est une balade avec un guide local dont la réservation est gratuite ; à la fin, vous donnez au guide ce qui vous semble juste." }] : []),
    { q: `Combien d’expériences y a-t-il à ${city} ?`, a: `Il y a aujourd’hui ${plural(tours, "visite", "visites")} et ${plural(free, "free tour", "free tours")} à ${city} sur Travel Puzzle.` },
    {
      q: "Puis-je annuler ma réservation ?",
      a: "Les free tours s’annulent gratuitement à tout moment ; si votre groupe paie un tarif fixe, l’annulation avec remboursement est possible jusqu’à 24 h avant. Chaque visite payante a son propre délai, indiqué sur sa page avant la réservation.",
    },
    { q: "Pouvez-vous m’aider pour le reste du voyage ?", a: "Oui. Mila, notre assistante IA, vous aide sur WhatsApp pour les transferts et d’autres expériences." },
  ],
  tourTitle: (title, city, isFreeTour) => `${title.trim()} – ${isFreeTour ? "Free tour" : "Visite"} à ${city.trim()} | ${BRAND}`,
  tourDescription: (isFreeTour, city, notice) => `${isFreeTour ? "Free tour" : "Visite"} à ${city} avec un guide local. ${notice ?? ""}`,
  and: "et",
  featured: "Activités à la une",
};

const IT: HubCopy = {
  home: "Home",
  destinos: "Destinazioni",
  destinosTitle: "Destinazioni: viaggi e tour",
  destinosEyebrow: "Destinazioni",
  countryEyebrow: "Destinazione",
  destinosIntro: "Scegli il tuo paese e la tua città: tour, transfer e free tour con guide locali.",
  destinosEmpty: ["Presto vedrai qui le destinazioni. Nel frattempo, ", "cerca la tua esperienza", "."],
  destinosDescription: (where) => `Esperienze, transfer e free tour ${where ? `a ${where}` : "in tutto il mondo"}, con guide locali e l’aiuto di Mila, assistente con IA, su WhatsApp.`,
  countryIntro: (country) => `Città di ${country} con tour e free tour con guide locali.`,
  countryDescription: (cities, more, country) => `Tour e free tour a ${cities}${more ? " e in altre città" : ""} (${country}), con guide locali.`,
  countryList: (country) => `Destinazioni: ${country}`,
  cityCount: (n) => `${n} ${n === 1 ? "città" : "città"}`,
  countryCityTours: (free, tours) => `${tours} tour · ${free} free tour`,
  cityList: (city) => `Esperienze a ${city}`,
  freeToursCityTitle: (city) => `Free tour a ${city.trim()}: decidi tu quanto vale | ${BRAND}`,
  mixedCityTitle: (city) => `Tour a ${city.trim()}: escursioni e free tour | ${BRAND}`,
  cityToursTitle: (city) => `Cosa fare a ${city.trim()}: tour ed escursioni | ${BRAND}`,
  cityDescription: (free, tours, city, country) => `${counts([[tours, plural(tours, "tour", "tour")], [free, plural(free, "free tour", "free tour")]], "e")} a ${city} (${country}), con guide locali. Prenota online o con Mila, assistente con IA, su WhatsApp.`,
  cityFreeIntro: (city, free, tours) => `${counts([[tours, plural(tours, "tour", "tour")], [free, `${free} in ${FREE_PUZZLE_LABEL}`]], "e")} con guide locali a ${city}.`,
  freeSection: `${FREE_PUZZLE_LABEL} (${PRIMERA_PIEZA_LABEL})`,
  freeSubtitle: "Prenotare è gratis; alla fine dai alla guida quello che ritieni giusto.",
  freeHeading: (city) => `${FREE_PUZZLE_LABEL}: free walking tour a ${city.trim()}`,
  freeLead: `${FREE_PUZZLE_LABEL} è la nostra collezione di free tour: prenota gratis e lascia alla guida la mancia che ritieni giusta. I gruppi numerosi possono avere una tariffa fissa.`,
  toursSection: "Tour",
  toursSubtitle: "Tour a pagamento e viaggi di Travel Puzzle.",
  transfersSection: "Transfer",
  transfersSubtitle: "Ogni scheda indica chi riscuote il pagamento.",
  guide: (city) => `Guida di ${city}`,
  faqTitle: "Domande frequenti",
  faq: (city, free, tours) => [
    ...(free ? [{ q: `Che cos’è un free tour a ${city}?`, a: "È una passeggiata con una guida locale in cui prenotare è gratis; alla fine dai alla guida quello che ritieni giusto." }] : []),
    { q: `Quante esperienze ci sono a ${city}?`, a: `Oggi ci sono ${plural(tours, "tour", "tour")} e ${plural(free, "free tour", "free tour")} a ${city} su Travel Puzzle.` },
    {
      q: "Posso cancellare la prenotazione?",
      a: "I free tour si cancellano gratis in qualsiasi momento; se il tuo gruppo paga una tariffa fissa, la cancellazione con rimborso è possibile fino a 24 h prima. Ogni tour a pagamento ha il proprio termine, indicato nella sua pagina prima di prenotare.",
    },
    { q: "Mi aiutate con il resto del viaggio?", a: "Sì. Mila, la nostra assistente con IA, ti aiuta su WhatsApp con transfer e altre esperienze." },
  ],
  tourTitle: (title, city, isFreeTour) => `${title.trim()} – ${isFreeTour ? "Free tour" : "Tour"} a ${city.trim()} | ${BRAND}`,
  tourDescription: (isFreeTour, city, notice) => `${isFreeTour ? "Free tour" : "Tour"} a ${city} con una guida locale. ${notice ?? ""}`,
  and: "e",
  featured: "Attività in evidenza",
};

const DE: HubCopy = {
  home: "Startseite",
  destinos: "Reiseziele",
  destinosTitle: "Reiseziele: Reisen und Touren",
  destinosEyebrow: "Reiseziele",
  countryEyebrow: "Reiseziel",
  destinosIntro: "Wählen Sie Land und Stadt: Touren, Transfers und Free tours mit lokalen Guides.",
  destinosEmpty: ["Die Reiseziele erscheinen bald hier. Bis dahin: ", "Finden Sie Ihr Erlebnis", "."],
  destinosDescription: (where) => `Erlebnisse, Transfers und Free tours ${where ? `in ${where}` : "weltweit"}, mit lokalen Guides und Mila, der KI-Assistentin, auf WhatsApp.`,
  countryIntro: (country) => `Städte in ${country} mit Touren und Free tours mit lokalen Guides.`,
  countryDescription: (cities, more, country) => `Touren und Free tours in ${cities}${more ? " und weiteren Städten" : ""} (${country}), mit lokalen Guides.`,
  countryList: (country) => `Reiseziele in ${country}`,
  cityCount: (n) => `${n} ${n === 1 ? "Stadt" : "Städte"}`,
  countryCityTours: (free, tours) => `${tours} Touren · ${free} Free tours`,
  cityList: (city) => `Erlebnisse in ${city}`,
  freeToursCityTitle: (city) => `Free tours in ${city.trim()}: Sie entscheiden, was es wert ist | ${BRAND}`,
  mixedCityTitle: (city) => `Touren in ${city.trim()}: Ausflüge und Free tours | ${BRAND}`,
  cityToursTitle: (city) => `Unternehmungen in ${city.trim()}: Touren und Ausflüge | ${BRAND}`,
  cityDescription: (free, tours, city, country) => `${counts([[tours, plural(tours, "Tour", "Touren")], [free, plural(free, "Free tour", "Free tours")]], "und")} in ${city} (${country}), mit lokalen Guides. Online buchen oder mit Mila, der KI-Assistentin, auf WhatsApp.`,
  cityFreeIntro: (city, free, tours) => `${counts([[tours, plural(tours, "Tour", "Touren")], [free, `${free} bei ${FREE_PUZZLE_LABEL}`]], "und")} mit lokalen Guides in ${city}.`,
  freeSection: `${FREE_PUZZLE_LABEL} (${PRIMERA_PIEZA_LABEL})`,
  freeSubtitle: "Die Buchung ist kostenlos; am Ende geben Sie dem Guide, was Sie für angemessen halten.",
  freeHeading: (city) => `${FREE_PUZZLE_LABEL}: Free Walking Tours in ${city.trim()}`,
  freeLead: `${FREE_PUZZLE_LABEL} ist unsere Sammlung von Free tours: kostenlos buchen und dem Guide das Trinkgeld geben, das Sie für angemessen halten. Für große Gruppen kann ein Festpreis gelten.`,
  toursSection: "Touren",
  toursSubtitle: "Kostenpflichtige Touren und Reisen von Travel Puzzle.",
  transfersSection: "Transfers",
  transfersSubtitle: "Auf jeder Karte steht, wer die Zahlung einzieht.",
  guide: (city) => `Reiseführer ${city}`,
  faqTitle: "Häufige Fragen",
  faq: (city, free, tours) => [
    ...(free ? [{ q: `Was ist eine Free tour in ${city}?`, a: "Ein Rundgang mit einem lokalen Guide, bei dem die Buchung kostenlos ist; am Ende geben Sie dem Guide, was Sie für angemessen halten." }] : []),
    { q: `Wie viele Erlebnisse gibt es in ${city}?`, a: `Heute gibt es ${plural(tours, "Tour", "Touren")} und ${plural(free, "Free tour", "Free tours")} in ${city} bei Travel Puzzle.` },
    {
      q: "Kann ich meine Buchung stornieren?",
      a: "Free tours lassen sich jederzeit kostenlos stornieren; zahlt Ihre Gruppe einen Festpreis, ist die Stornierung mit Erstattung bis 24 h vorher möglich. Für jede kostenpflichtige Tour gilt eine eigene Frist, die vor der Buchung auf ihrer Seite steht.",
    },
    { q: "Helfen Sie mir beim Rest der Reise?", a: "Ja. Mila, unsere KI-Assistentin, hilft Ihnen über WhatsApp mit Transfers und weiteren Erlebnissen." },
  ],
  tourTitle: (title, city, isFreeTour) => `${title.trim()} – ${isFreeTour ? "Free tour" : "Tour"} in ${city.trim()} | ${BRAND}`,
  tourDescription: (isFreeTour, city, notice) => `${isFreeTour ? "Free tour" : "Tour"} in ${city} mit einem lokalen Guide. ${notice ?? ""}`,
  and: "und",
  featured: "Empfohlene Aktivitäten",
};

const BY_LANG: Record<string, HubCopy> = { es: ES, en: EN, pt: PT, fr: FR, it: IT, de: DE };

// REQ-12247: el nombre del país no concuerda con una preposición fija («à Espagne», «de China»): va tras dos puntos.
const PREPOSICION: Record<string, [string, string]> = { pt: ["em", ":"], fr: ["à", " :"], it: ["a", ":"], de: ["in", ":"] };
const PAIS_SIN_ARTICULO: Record<string, Partial<HubCopy>> = {
  pt: {
    countryIntro: (c) => `${c}: cidades com free tours e tours com guias locais.`,
    countryDescription: (cities, more, c) => `Free tours e tours em ${cities}${more ? " e mais cidades" : ""} (${c}), com guias locais.`,
  },
  fr: { countryIntro: (c) => `${c} : villes avec des free tours et des visites avec des guides locaux.` },
  it: { countryIntro: (c) => `${c}: città con free tour e tour con guide locali.` },
  de: { countryIntro: (c) => `${c}: Städte mit Free tours und Touren mit lokalen Guides.` },
};
const conPaises = (lang: string, base: HubCopy): HubCopy => {
  const p = PREPOSICION[lang];
  if (!p) return base;
  return { ...base, ...PAIS_SIN_ARTICULO[lang], destinosDescription: (where) => base.destinosDescription(where).replace(` ${p[0]} ${where}`, `${p[1]} ${where}`) };
};

// REQ-665 REQ-11427 REQ-11528
export const hubCopy = (lang: string): HubCopy => conPaises(lang, BY_LANG[lang] ?? EN);
