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
  | (Base & { kind: "facts"; intro: string; rows: { label: string; value: string }[]; link: { label: string; href: string } })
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

function factRows(lang: string): { label: string; value: string }[] {
  const f = agencyFacts();
  const es = lang === "es";
  return [
    f.holder && { label: es ? "Titular" : "Owner", value: es ? `${f.holder}, con nombre comercial Travel Puzzle` : `${f.holder}, trading as Travel Puzzle` },
    f.rnt && { label: es ? "Registro Nacional de Turismo" : "National Tourism Registry (RNT)", value: f.rnt },
    f.profeco && { label: es ? "Contrato de adhesión ante Profeco" : "Consumer contract registered with Profeco", value: es ? `No. ${f.profeco}` : `No. ${f.profeco}` },
  ].filter((r): r is { label: string; value: string } => !!r);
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

// REQ-11792: el resto de la página sigue en es/en; pt, fr, de e it llevan su misión y visión.
export function aboutContent(lang: string): AboutContent {
  if (lang === "es") return ES();
  const c = EN();
  if (!Object.hasOwn(PROPOSITO, lang)) return c;
  return { ...c, sections: c.sections.map((s) => (s.id === "proposito" ? proposito(lang as SupportedLanguage) : s)) };
}

/** D8: hay cifras que mostrar (si no, la sección «Hoy en el sitio» no sale ni siquiera con su título). */
import { hasLiveStats } from "./public-stats";
export { hasLiveStats };

/** REQ-243: secciones que se pintan, en orden, ya sin la de cifras si no hay datos. La numeración no salta. */
export function aboutSectionsToShow(sections: AboutSection[], stats: Parameters<typeof hasLiveStats>[0]): AboutSection[] {
  return sections.filter((s) => s.kind !== "stats" || hasLiveStats(stats));
}
