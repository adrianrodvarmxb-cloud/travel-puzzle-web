/**
 * Copy de /nosotros (es/en). Puro.
 * REQ-243: cada sección tiene estado. Solo se pinta la «aprobada» y sin huecos `[PO: …]`. Lo que falta del cliente
 * (frase de marca) queda aquí como borrador marcado y no sale en el sitio.
 * REQ-244: solo promete lo que hay en producción. Los tours los operan guías y agencias de cada destino; Travel Puzzle
 * es la agencia que ayuda a elegirlos y reservarlos (nunca se dice que los arman expertos, nunca un proveedor como operador).
 * Fuentes del borrador: plan del 6 nov 2026 (scratchpad paginas-nuevas/nosotros-contacto.md) y Drive 2023.
 */
import { TERMINOS } from "@/legal/lib/terminos";
import { textsOf } from "@/site/lib/vocab";
import type { SupportedLanguage } from "@/types";

export type SectionStatus = "aprobado" | "pendiente";
export interface Card { title: string; text: string; link?: { label: string; href: string } }

interface Base { id: string; status: SectionStatus; eyebrow: string; title: string }
export type AboutSection =
  | (Base & { kind: "story"; paragraphs: string[]; photo: { src: string; alt: string } | null; caption: string })
  | (Base & { kind: "cards"; cards: Card[] })
  | (Base & { kind: "facts"; intro: string; rows: { label: string; value: string; link?: { label: string; href: string } }[]; link: { label: string; href: string } })
  | (Base & { kind: "stats" })
  | (Base & { kind: "quote"; text: string })
  | (Base & { kind: "team"; members: { name: string; role: string; photo: string | null; trayectoria: string; linkedin?: string }[]; note: string });

export interface AboutContent {
  eyebrow: string;
  h1: string;
  lead: string;
  breadcrumbHome: string;
  meta: { title: string; description: string };
  sections: AboutSection[];
}

export const ABOUT_SECTIONS = ["historia", "proposito", "como-trabajamos", "cifras", "agencia", "equipo", "frase"] as const;

const GAP = /\[PO:/;

/** Hueco del cliente sin llenar: texto con [PO: …] o equipo sin personas confirmadas. */
export function hasPendingGap(s: AboutSection): boolean {
  if (textsOf(s).some((t) => GAP.test(t))) return true;
  if (s.kind === "team" && s.members.length === 0) return true;
  if (s.kind === "story" && !s.paragraphs.length) return true;
  return false;
}

// REQ-243
export function visibleAboutSections(c: AboutContent): AboutSection[] {
  return c.sections.filter((s) => s.status === "aprobado" && !hasPendingGap(s));
}

const titleCase = (s: string) => s.toLowerCase().replace(/(^|\s)\p{L}/gu, (m) => m.toUpperCase());

/** Datos de la agencia tomados del texto vigente de /terminos (fuente única; si no se encuentran, la fila no sale). */
export function agencyFacts(terms: string = TERMINOS): { holder: string | null; rnt: string | null; profeco: string | null } {
  const holder = /^([A-ZÁÉÍÓÚÑ ]+), con nombre comercial TRAVEL PUZZLE/.exec(terms)?.[1] ?? null;
  return {
    holder: holder ? titleCase(holder.trim()) : null,
    // REQ-10980: el folio del RNT puede ser alfanumérico (p. ej. 0410005dffc63).
    rnt: /Registro Nacional de Turismo No\. ([0-9A-Za-z]+)/.exec(terms)?.[1] ?? null,
    profeco: /Procuraduría Federal del Consumidor con el No\. ([\d-]+)/.exec(terms)?.[1] ?? null,
  };
}

// REQ-12467: enlace al registro oficial de Profeco (RPCA), comprobado el 31-12-2026.
const VERIFICAR_PROFECO: Record<SupportedLanguage, string> = { es: "Ver en el registro oficial de Profeco", en: "View it in Profeco's official registry", pt: "Ver no registro oficial da Profeco", fr: "Voir dans le registre officiel de la Profeco", de: "Im offiziellen Profeco-Register ansehen", it: "Vedi nel registro ufficiale della Profeco" };

function factRows(lang: SupportedLanguage, t?: [titular: string, comercial: string, rnt: string, profeco: string]): Extract<AboutSection, { kind: "facts" }>["rows"] {
  const f = agencyFacts();
  const es = lang === "es";
  const [titular, comercial, rnt, profeco] = t ?? (es ? ["Titular", "con nombre comercial", "Registro Nacional de Turismo", "Contrato de adhesión ante Profeco"] : ["Owner", "trading as", "National Tourism Registry (RNT)", "Consumer contract registered with Profeco"]);
  return [
    f.holder && { label: titular, value: `${f.holder}, ${comercial} Travel Puzzle` },
    f.rnt && { label: rnt, value: f.rnt },
    f.profeco && { label: profeco, value: `No. ${f.profeco}`, link: { label: VERIFICAR_PROFECO[lang], href: `https://rpca.profeco.gob.mx/getDoc?p=${f.profeco}` } },
  ].filter((r): r is Exclude<typeof r, null | ""> => !!r);
}

// REQ-11792 (PO, 22-12-2026, «Sí, los dos»): misión y visión aprobadas, en los 6 idiomas del sitio.
const PROPOSITO: Record<SupportedLanguage, [eyebrow: string, title: string, mision: string, texto: string, vision: string, texto: string]> = {
  es: ["Propósito", "Misión y visión", "Misión", "Armar la experiencia de tus sueños en los destinos que elijas, con buenos itinerarios y guías locales.", "Visión", "Ser la agencia mexicana a la que vuelves porque cada viaje queda armado a tu medida."],
  en: ["Purpose", "Mission and vision", "Mission", "To put together the experience of your dreams in the destinations you choose, with good itineraries and local guides.", "Vision", "To be the Mexican agency you come back to because every trip is built to fit you."],
  pt: ["Propósito", "Missão e visão", "Missão", "Montar a experiência dos seus sonhos nos destinos que você escolher, com bons roteiros e guias locais.", "Visão", "Ser a agência mexicana à qual você volta porque cada viagem é montada sob medida para você."],
  fr: ["Raison d’être", "Mission et vision", "Mission", "Composer l’expérience de vos rêves dans les destinations de votre choix, avec de bons itinéraires et des guides locaux.", "Vision", "Être l’agence mexicaine vers laquelle vous revenez parce que chaque voyage est composé à votre mesure."],
  de: ["Unser Antrieb", "Mission und Vision", "Mission", "Das Erlebnis deiner Träume an den Reisezielen deiner Wahl zusammenstellen, mit guten Reiserouten und lokalen Guides.", "Vision", "Die mexikanische Agentur zu sein, zu der du zurückkommst, weil jede Reise auf dich zugeschnitten ist."],
  it: ["Il nostro scopo", "Missione e visione", "Missione", "Comporre l’esperienza dei tuoi sogni nelle destinazioni che scegli, con buoni itinerari e guide locali.", "Visione", "Essere l’agenzia messicana da cui torni perché ogni viaggio è costruito su misura per te."],
};

function proposito(lang: SupportedLanguage): AboutSection {
  const [eyebrow, title, mision, textoMision, vision, textoVision] = PROPOSITO[lang];
  return { id: "proposito", kind: "cards", status: "aprobado", eyebrow, title, cards: [{ title: mision, text: textoMision }, { title: vision, text: textoVision }] };
}

const ES = (): AboutContent => ({
  eyebrow: "Nosotros",
  h1: "Nosotros",
  lead: "Somos Travel Puzzle, una agencia de viajes mexicana. Te armamos tu viaje: te ayudamos a elegir tours y traslados en tu destino, y Mila, nuestra asistente con IA, te acompaña por WhatsApp.",
  breadcrumbHome: "Inicio",
  meta: {
    title: "Agencia de viajes mexicana: quiénes somos", // REQ-11611: la marca con lo que es, para la búsqueda «Travel Puzzle»
    description: "Conoce Travel Puzzle, agencia de viajes mexicana: te ayudamos a elegir tours y traslados en tu destino, con Mila, asistente con IA, por WhatsApp.",
  },
  sections: [
    {
      id: "historia", kind: "story", status: "aprobado", eyebrow: "Nuestra historia", title: "Una viajera que armaba sus propios viajes",
      paragraphs: [
        // REQ-11261 (PO, 11-12-2026): datos de Adri para la historia. REQ-11262: texto aprobado por el PO («2 aprobado», 11-12-2026 22:23 UTC).
        "Claudia Leticia Rodríguez Laveaga, socia fundadora y directora de Travel Puzzle, viaja desde los 22 años. Egresada del Tecnológico de Monterrey como licenciada en Ciencias de la Comunicación, con su primer sueldo cumplió la meta que de niña les había compartido a sus papás: conocer Europa. Ahí empezó su pasión por los viajes; hoy ha visitado más de 40 países.",
        "Por años armó sus propios itinerarios: vuelos, hoteles, tours y rutas en tren. El 16 de mayo de 2023, en la Ciudad de México, decidió que esa experiencia sería su empresa: así nació Travel Puzzle, con Japón, Corea y Tailandia como primera oferta. Veinte días después se sumó Adrián Rodvar como socio fundador, a cargo del crecimiento y el marketing digital.",
        "A los tres meses ya operaba sus primeros paquetes, la saga «Descubre Japón by Travel Puzzle».",
      ],
      photo: null,
      caption: "", // las fotos de los socios van en «Equipo» (REQ-11262)
    },
    proposito("es"),
    {
      id: "como-trabajamos", kind: "cards", status: "aprobado", eyebrow: "Cómo trabajamos", title: "Así te ayudamos",
      cards: [
        { title: "Tú eliges la ciudad y el tour", text: "Busca por ciudad y elige tu tour. Si quieres ayuda, Mila, nuestra asistente con IA, te propone tours y horarios para los días que tienes." },
        { title: "Guías locales en cada destino", text: "Los tours los operan guías y agencias de cada ciudad. Nosotros te ayudamos a elegirlos y a reservarlos." },
        { title: "Hablas con Travel Puzzle", text: "Toda la comunicación sobre tus reservas es con nosotros, por WhatsApp o en info@travelpuzzle.com.mx, de 10:00 a 14:00 y de 16:00 a 20:00 horas." },
        { title: "Reglas a la vista", text: "Las condiciones de reserva y cancelación están publicadas antes de que reserves.", link: { label: "Términos y condiciones", href: "/terminos" } },
      ],
    },
    { id: "cifras", kind: "stats", status: "pendiente", /* REQ-3497: oculta; volver a "aprobado" para mostrarla */ eyebrow: "Hoy en el sitio", title: "Lo que puedes reservar hoy" },
    {
      id: "agencia", kind: "facts", status: "aprobado", eyebrow: "Datos de la agencia", title: "Quién está detrás",
      intro: "Estos datos son los mismos de nuestros Términos y condiciones.",
      rows: factRows("es"),
      link: { label: "Leer los Términos y condiciones", href: "/terminos" },
    },
    {
      id: "equipo", kind: "team", status: "aprobado", eyebrow: "Equipo", title: "Socios fundadores",
      // REQ-11262 (PO, 11-12-2026): «A los dos nos pones como socios fundadores»; fotos de LinkedIn; cargos en inglés («CEO & Founder», PO 12-12 01:14 UTC).
      members: [
        { name: "Claudia Leticia Rodríguez Laveaga", role: "CEO & Founder", photo: "/nosotros/claudia-rodriguez.jpg", trayectoria: "Viaja desde los 22 años y ha visitado más de 40 países." },
        { name: "Adrián Rodvar", role: "Co-Founder & Growth Marketing Director", photo: "/nosotros/adrian-rodvar.jpg", trayectoria: "Antes, siete años en experiencia del cliente en Telmex (2016 a 2023).", linkedin: "https://www.linkedin.com/in/adrianrodvar/" },
      ],
      note: "",
    },
    {
      id: "frase", kind: "quote", status: "pendiente", eyebrow: "", title: "",
      text: "Vivimos un viaje tres veces: cuando lo soñamos, cuando lo vivimos y cuando lo recordamos. [PO: confirmar que se usa (presentación 2023)]",
    },
  ],
});

const EN = (): AboutContent => ({
  eyebrow: "About us",
  h1: "About us",
  lead: "We are Travel Puzzle, a Mexican travel agency. We build your trip: we help you choose tours and transfers at your destination, and Mila, our AI assistant, is with you on WhatsApp.",
  breadcrumbHome: "Home",
  meta: ES().meta, // REQ-243: metadatos solo en español (D7).
  sections: [
    {
      id: "historia", kind: "story", status: "aprobado", eyebrow: "Our story", title: "A traveler who planned her own trips",
      // REQ-11262: traducción del texto aprobado en español.
      paragraphs: [
        "Claudia Leticia Rodríguez Laveaga, co-founder and director of Travel Puzzle, has been traveling since she was 22. A Communication Sciences graduate of Tecnológico de Monterrey, she used her first paycheck to reach the goal she had shared with her parents as a girl: to see Europe. That is where her passion for travel began; today she has visited more than 40 countries.",
        "For years she planned her own itineraries: flights, hotels, tours and train routes. On May 16, 2023, in Mexico City, she decided that this experience would become her company: that is how Travel Puzzle was born, with Japan, Korea and Thailand as its first offer. Twenty days later Adrián Rodvar joined as co-founder, in charge of growth and digital marketing.",
        "Within three months it was already running its first packages, the «Descubre Japón by Travel Puzzle» series.",
      ],
      photo: null, caption: "",
    },
    proposito("en"),
    {
      id: "como-trabajamos", kind: "cards", status: "aprobado", eyebrow: "How we work", title: "How we help you",
      cards: [
        { title: "You choose the city and the tour", text: "Search by city and pick your tour. If you want help, Mila, our AI assistant, will suggest tours and times for the days you have." },
        { title: "Local guides at every destination", text: "Tours are run by guides and agencies in each city. We help you choose and book them." },
        { title: "You talk to Travel Puzzle", text: "All communication about your bookings is with us, on WhatsApp or at info@travelpuzzle.com.mx, from 10:00 to 14:00 and 16:00 to 20:00." },
        { title: "Clear rules", text: "Booking and cancellation conditions are published before you book.", link: { label: "Terms and conditions", href: "/terminos" } },
      ],
    },
    { id: "cifras", kind: "stats", status: "pendiente", /* REQ-3497: oculta; volver a "aprobado" para mostrarla */ eyebrow: "On the site today", title: "What you can book today" },
    {
      id: "agencia", kind: "facts", status: "aprobado", eyebrow: "Agency details", title: "Who is behind it",
      intro: "These details match our Terms and conditions (in Spanish).",
      rows: factRows("en"),
      link: { label: "Read the Terms and conditions", href: "/terminos" },
    },
    {
      id: "equipo", kind: "team", status: "aprobado", eyebrow: "Team", title: "Co-founders",
      members: [
        { name: "Claudia Leticia Rodríguez Laveaga", role: "CEO & Founder", photo: "/nosotros/claudia-rodriguez.jpg", trayectoria: "Traveling since age 22, with more than 40 countries visited." },
        { name: "Adrián Rodvar", role: "Co-Founder & Growth Marketing Director", photo: "/nosotros/adrian-rodvar.jpg", trayectoria: "Before that, seven years in customer experience at Telmex (2016 to 2023).", linkedin: "https://www.linkedin.com/in/adrianrodvar/" },
      ],
      note: "",
    },
    { id: "frase", kind: "quote", status: "pendiente", eyebrow: "", title: "", text: "[PO: frase de marca]" },
  ],
});

type Resto = [eyebrow: string, lead: string, home: string, hEyebrow: string, hTitle: string, parrafos: string[], wEyebrow: string, wTitle: string, cards: [string, string][], terminos: string, sEyebrow: string, sTitle: string, aEyebrow: string, aTitle: string, aIntro: string, aLink: string, eEyebrow: string, eTitle: string, filas: [string, string, string, string]];

// REQ-11931: traducción de cortesía de la página (es manda).
const RESTO: Record<"pt" | "fr" | "de" | "it", Resto> = {
  pt: ["Sobre nós", "Somos a Travel Puzzle, uma agência de viagens mexicana. Montamos sua viagem: ajudamos a escolher passeios e traslados no destino, e a Mila, nossa assistente com IA, acompanha você pelo WhatsApp.", "Início", "Nossa história", "Uma viajante que montava as próprias viagens", ["Claudia Leticia Rodríguez Laveaga, sócia fundadora e diretora da Travel Puzzle, viaja desde os 22 anos. Formada em Ciências da Comunicação pelo Tecnológico de Monterrey, com o primeiro salário cumpriu a meta que contava aos pais quando menina: conhecer a Europa. Ali começou sua paixão por viagens; hoje já visitou mais de 40 países.", "Durante anos montou os próprios roteiros: voos, hotéis, passeios e rotas de trem. Em 16 de maio de 2023, na Cidade do México, decidiu que essa experiência seria sua empresa: assim nasceu a Travel Puzzle, com Japão, Coreia e Tailândia como primeira oferta. Vinte dias depois Adrián Rodvar entrou como sócio fundador, à frente do crescimento e do marketing digital.", "Três meses depois já operava seus primeiros pacotes, a série «Descubre Japón by Travel Puzzle»."], "Como trabalhamos", "Assim ajudamos você", [["Você escolhe a cidade e o passeio", "Busque por cidade e escolha seu passeio. Se quiser ajuda, a Mila, nossa assistente com IA, propõe passeios e horários para os seus dias."], ["Guias locais em cada destino", "Os passeios são operados por guias e agências de cada cidade. Nós ajudamos a escolher e reservar."], ["Você fala com a Travel Puzzle", "Toda a comunicação sobre suas reservas é conosco, pelo WhatsApp ou em info@travelpuzzle.com.mx, das 10:00 às 14:00 e das 16:00 às 20:00."], ["Regras à vista", "As condições de reserva e cancelamento são publicadas antes de você reservar."]], "Termos e condições", "No site hoje", "O que você pode reservar hoje", "Dados da agência", "Quem está por trás", "Estes dados são os mesmos dos nossos Termos e condições (em espanhol).", "Ler os Termos e condições", "Equipe", "Sócios fundadores", ["Titular", "nome comercial", "Registro Nacional de Turismo (México)", "Contrato de adesão na Profeco"]],
  fr: ["Qui sommes-nous", "Nous sommes Travel Puzzle, une agence de voyages mexicaine. Nous composons votre voyage : nous vous aidons à choisir visites et transferts à destination, et Mila, notre assistante IA, vous accompagne sur WhatsApp.", "Accueil", "Notre histoire", "Une voyageuse qui organisait ses propres voyages", ["Claudia Leticia Rodríguez Laveaga, cofondatrice et directrice de Travel Puzzle, voyage depuis ses 22 ans. Diplômée en sciences de la communication du Tecnológico de Monterrey, elle a utilisé son premier salaire pour atteindre le but qu’elle confiait à ses parents enfant : découvrir l’Europe. Sa passion du voyage est née là ; elle a aujourd’hui visité plus de 40 pays.", "Pendant des années, elle a préparé ses propres itinéraires : vols, hôtels, visites et trajets en train. Le 16 mai 2023, à Mexico, elle a décidé que cette expérience deviendrait son entreprise : ainsi est née Travel Puzzle, avec le Japon, la Corée et la Thaïlande comme première offre. Vingt jours plus tard, Adrián Rodvar l’a rejointe comme cofondateur, chargé de la croissance et du marketing digital.", "Trois mois plus tard, l’agence opérait déjà ses premiers séjours, la série « Descubre Japón by Travel Puzzle »."], "Notre méthode", "Comment nous vous aidons", [["Vous choisissez la ville et la visite", "Cherchez par ville et choisissez votre visite. Si vous voulez de l’aide, Mila, notre assistante IA, vous propose visites et horaires pour vos jours."], ["Des guides locaux à chaque destination", "Les visites sont assurées par des guides et des agences de chaque ville. Nous vous aidons à les choisir et à les réserver."], ["Vous parlez avec Travel Puzzle", "Toute la communication sur vos réservations passe par nous, sur WhatsApp ou à info@travelpuzzle.com.mx, de 10 h à 14 h et de 16 h à 20 h."], ["Des règles claires", "Les conditions de réservation et d’annulation sont publiées avant que vous réserviez."]], "Conditions générales", "Sur le site aujourd’hui", "Ce que vous pouvez réserver aujourd’hui", "Informations sur l’agence", "Qui est derrière", "Ces informations sont les mêmes que dans nos Conditions générales (en espagnol).", "Lire les Conditions générales", "Équipe", "Cofondateurs", ["Titulaire", "sous le nom commercial", "Registre national du tourisme (Mexique)", "Contrat type enregistré auprès de la Profeco"]],
  de: ["Über uns", "Wir sind Travel Puzzle, ein mexikanisches Reisebüro. Wir stellen deine Reise zusammen: Wir helfen dir, Touren und Transfers am Reiseziel zu wählen, und Mila, unsere KI-Assistentin, begleitet dich über WhatsApp.", "Startseite", "Unsere Geschichte", "Eine Reisende, die ihre Reisen selbst plante", ["Claudia Leticia Rodríguez Laveaga, Mitgründerin und Leiterin von Travel Puzzle, reist seit ihrem 22. Lebensjahr. Nach dem Abschluss in Kommunikationswissenschaften am Tecnológico de Monterrey erfüllte sie sich mit dem ersten Gehalt das Ziel, von dem sie als Kind ihren Eltern erzählt hatte: Europa kennenlernen. Dort begann ihre Reiseleidenschaft; heute hat sie mehr als 40 Länder besucht.", "Jahrelang plante sie ihre Routen selbst: Flüge, Hotels, Touren und Bahnstrecken. Am 16. Mai 2023 beschloss sie in Mexiko-Stadt, aus dieser Erfahrung ihr Unternehmen zu machen: So entstand Travel Puzzle mit Japan, Korea und Thailand als erstem Angebot. Zwanzig Tage später kam Adrián Rodvar als Mitgründer dazu, verantwortlich für Wachstum und digitales Marketing.", "Drei Monate später führte sie bereits die ersten Reisepakete durch, die Reihe «Descubre Japón by Travel Puzzle»."], "So arbeiten wir", "So helfen wir dir", [["Du wählst Stadt und Tour", "Suche nach Stadt und wähle deine Tour. Wenn du Hilfe möchtest, schlägt dir Mila, unsere KI-Assistentin, Touren und Zeiten für deine Tage vor."], ["Lokale Guides an jedem Ziel", "Die Touren führen Guides und Agenturen der jeweiligen Stadt durch. Wir helfen dir beim Auswählen und Buchen."], ["Du sprichst mit Travel Puzzle", "Alles zu deinen Buchungen läuft über uns, auf WhatsApp oder unter info@travelpuzzle.com.mx, von 10:00 bis 14:00 und von 16:00 bis 20:00 Uhr."], ["Klare Regeln", "Die Buchungs- und Stornobedingungen stehen fest, bevor du buchst."]], "Allgemeine Geschäftsbedingungen", "Heute auf der Website", "Was du heute buchen kannst", "Angaben zur Agentur", "Wer dahintersteht", "Diese Angaben entsprechen unseren Geschäftsbedingungen (auf Spanisch).", "Geschäftsbedingungen lesen", "Team", "Gründer", ["Inhaberin", "Handelsname", "Nationales Tourismusregister (Mexiko)", "Mustervertrag bei der Profeco"]],
  it: ["Chi siamo", "Siamo Travel Puzzle, un’agenzia di viaggi messicana. Componiamo il tuo viaggio: ti aiutiamo a scegliere tour e trasferimenti a destinazione, e Mila, la nostra assistente con IA, ti segue su WhatsApp.", "Home", "La nostra storia", "Una viaggiatrice che organizzava da sé i propri viaggi", ["Claudia Leticia Rodríguez Laveaga, socia fondatrice e direttrice di Travel Puzzle, viaggia da quando aveva 22 anni. Laureata in Scienze della comunicazione al Tecnológico de Monterrey, con il primo stipendio ha raggiunto l’obiettivo che da bambina raccontava ai genitori: conoscere l’Europa. Lì è nata la passione per i viaggi; oggi ha visitato più di 40 paesi.", "Per anni ha costruito i propri itinerari: voli, hotel, tour e tragitti in treno. Il 16 maggio 2023, a Città del Messico, ha deciso che quell’esperienza sarebbe diventata la sua azienda: è nata così Travel Puzzle, con Giappone, Corea e Thailandia come prima offerta. Venti giorni dopo si è unito Adrián Rodvar come socio fondatore, responsabile della crescita e del marketing digitale.", "Dopo tre mesi gestiva già i primi pacchetti, la serie «Descubre Japón by Travel Puzzle»."], "Come lavoriamo", "Così ti aiutiamo", [["Scegli la città e il tour", "Cerca per città e scegli il tuo tour. Se vuoi aiuto, Mila, la nostra assistente con IA, ti propone tour e orari per i tuoi giorni."], ["Guide locali in ogni destinazione", "I tour sono gestiti da guide e agenzie di ogni città. Noi ti aiutiamo a sceglierli e prenotarli."], ["Parli con Travel Puzzle", "Tutta la comunicazione sulle prenotazioni è con noi, su WhatsApp o a info@travelpuzzle.com.mx, dalle 10:00 alle 14:00 e dalle 16:00 alle 20:00."], ["Regole chiare", "Le condizioni di prenotazione e cancellazione sono pubblicate prima che tu prenoti."]], "Termini e condizioni", "Oggi sul sito", "Cosa puoi prenotare oggi", "Dati dell’agenzia", "Chi c’è dietro", "Questi dati sono gli stessi dei nostri Termini e condizioni (in spagnolo).", "Leggi i Termini e condizioni", "Team", "Soci fondatori", ["Titolare", "con nome commerciale", "Registro nazionale del turismo (Messico)", "Contratto tipo registrato presso la Profeco"]],
};

// REQ-11931: la trayectoria de cada socio, en el orden de «equipo».
const TRAYECTORIA: Record<keyof typeof RESTO, [string, string]> = {
  pt: ["Viaja desde os 22 anos e já visitou mais de 40 países.", "Antes, sete anos em experiência do cliente na Telmex (2016 a 2023)."],
  fr: ["Elle voyage depuis ses 22 ans et a visité plus de 40 pays.", "Auparavant, sept ans dans l’expérience client chez Telmex (2016 à 2023)."],
  de: ["Reist seit ihrem 22. Lebensjahr und hat über 40 Länder besucht.", "Zuvor sieben Jahre im Bereich Kundenerlebnis bei Telmex (2016 bis 2023)."],
  it: ["Viaggia da quando aveva 22 anni e ha visitato più di 40 paesi.", "Prima, sette anni nella customer experience in Telmex (dal 2016 al 2023)."],
};

function traducida(lang: keyof typeof RESTO): AboutContent {
  const [eyebrow, lead, home, hEyebrow, hTitle, parrafos, wEyebrow, wTitle, cards, terminos, sEyebrow, sTitle, aEyebrow, aTitle, aIntro, aLink, eEyebrow, eTitle, filas] = RESTO[lang];
  const c = EN();
  const cambios: Record<string, object> = {
    historia: { eyebrow: hEyebrow, title: hTitle, paragraphs: parrafos },
    proposito: proposito(lang),
    "como-trabajamos": { eyebrow: wEyebrow, title: wTitle, cards: cards.map(([title, text], i) => ({ title, text, ...(i === 3 ? { link: { label: terminos, href: "/terminos" } } : {}) })) },
    cifras: { eyebrow: sEyebrow, title: sTitle },
    agencia: { eyebrow: aEyebrow, title: aTitle, intro: aIntro, rows: factRows(lang, filas), link: { label: aLink, href: "/terminos" } },
    equipo: { eyebrow: eEyebrow, title: eTitle, members: c.sections.flatMap((s) => (s.kind === "team" ? s.members.map((m, i) => ({ ...m, trayectoria: TRAYECTORIA[lang][i] })) : [])) },
  };
  return { ...c, eyebrow, h1: eyebrow, lead, breadcrumbHome: home, sections: c.sections.map((s) => ({ ...s, ...cambios[s.id] }) as AboutSection) };
}

// REQ-11792, REQ-11931
export function aboutContent(lang: string): AboutContent {
  if (lang === "es") return ES();
  return Object.hasOwn(RESTO, lang) ? traducida(lang as keyof typeof RESTO) : EN();
}

/** D8: hay cifras que mostrar (si no, la sección «Hoy en el sitio» no sale ni siquiera con su título). */
import { hasLiveStats } from "./public-stats";
export { hasLiveStats };

/** REQ-243: secciones que se pintan, en orden, ya sin la de cifras si no hay datos. La numeración no salta. */
export function aboutSectionsToShow(sections: AboutSection[], stats: Parameters<typeof hasLiveStats>[0]): AboutSection[] {
  return sections.filter((s) => s.kind !== "stats" || hasLiveStats(stats));
}
