/**
 * REQ-3449 a REQ-3451 (gate B2, REQ-3338): el blog en español y en inglés. Puro.
 * REQ-11520: y en portugués, francés, alemán e italiano, con la misma regla (campo `pt`/`fr`/`de`/`it` del artículo).
 * El artículo se escribe en español con su versión `en`; aquí se arma la versión de cada idioma sin mutar el registro.
 * En un idioma sin versión propia el artículo no existe (null): nunca se muestra el español en otro idioma.
 */
import type { Post } from "./schema";
import type { Pillar } from "./pillars";

export type BlogLang = "es" | "en" | "pt" | "fr" | "de" | "it";
/** REQ-11520: idiomas con versión propia del artículo, en el orden del sitio. */
export const BLOG_TRANSLATIONS = ["en", "pt", "fr", "de", "it"] as const;
export type BlogTranslation = (typeof BLOG_TRANSLATIONS)[number];
const isTranslation = (l: string): l is BlogTranslation => (BLOG_TRANSLATIONS as readonly string[]).includes(l);

// REQ-3449, REQ-11520
export function postLangs(p: Post): BlogLang[] {
  return ["es", ...BLOG_TRANSLATIONS.filter((l) => p[l])];
}

// REQ-3449, REQ-11520: el crédito visible de la foto en el idioma («Foto:» → «Photo:»); autor, banco y licencia no cambian.
const PHOTO: Record<BlogTranslation, string> = { en: "Photo:", pt: "Foto:", fr: "Photo :", de: "Foto:", it: "Foto:" };
const creditIn = (c: string, lang: BlogTranslation) => c.replace(/^Foto:/, PHOTO[lang]);

// REQ-3449, REQ-11520
export function localizePost(p: Post, lang: string): Post | null {
  if (lang === "es") return p;
  if (!isTranslation(lang) || !p[lang]) return null;
  const e = p[lang]!;
  const creditEn = (c: string) => creditIn(c, lang);
  return {
    ...p,
    targetTerm: e.targetTerm, title: e.title, seoTitle: e.seoTitle /* REQ-11608: nunca hereda el del español */, summary: e.summary, enBreve: e.enBreve, entrada: e.entrada,
    sections: e.sections, comoLoSabemos: e.comoLoSabemos,
    datos: p.datos?.map((d, i) => ({ ...d, text: e.datos?.[i]?.text ?? d.text })),
    visual: p.visual && e.visual ? { ...p.visual, ...e.visual } : p.visual,
    faq: e.faq ?? p.faq,
    cta: { ...p.cta, label: e.cta.label },
    cover: p.cover ? { ...p.cover, alt: e.cover?.alt ?? p.cover.alt, credit: creditEn(p.cover.credit) } : p.cover,
    imagenes: p.imagenes?.map((b, i) => ({
      ...b,
      pie: e.imagenes?.[i]?.pie ?? b.pie,
      fotos: b.fotos.map((f, j) => ({ ...f, alt: e.imagenes?.[i]?.alts[j] ?? f.alt, credit: creditEn(f.credit) })),
    })),
    // Los casos y las citas no se traducen: van solo en español (el agente no los usa).
    minicaso: undefined, citas: undefined,
  };
}

/** REQ-3449: entradas que existen en el idioma, ya en ese idioma. */
export function postsIn(posts: Post[], lang: string): Post[] {
  return posts.flatMap((p) => { const l = localizePost(p, lang); return l ? [l] : []; });
}

type PillarCopy = Record<string, Pick<Pillar, "name" | "h1" | "term" | "intro"> & { commercial: string }>;
const PILLAR_EN: PillarCopy = {
  china: { name: "China from Mexico", h1: "Traveling to China from Mexico", term: "travel to china from mexico", intro: "Guides to prepare your trip to China from Mexico: documents, payments, connectivity, routes and seasons.", commercial: "See trips to China" },
  peru: { name: "Peru and Machu Picchu", h1: "Traveling to Peru from Mexico", term: "travel to peru from mexico", intro: "Guides to prepare your trip to Peru from Mexico: getting to Machu Picchu, tickets, altitude and routes.", commercial: "See trips to Peru" },
  colombia: { name: "Colombia from Mexico", h1: "Traveling to Colombia from Mexico", term: "travel to colombia from mexico", intro: "Guides to prepare your trip to Colombia from Mexico: requirements, budget and routes.", commercial: "See trips to Colombia" },
  europa: { name: "Europe, first trip", h1: "Traveling to Europe from Mexico", term: "travel to europe from mexico", intro: "Guides for your first trip to Europe from Mexico: requirements, which cities to choose and how to get around.", commercial: "See tours in Europe" },
  mexico: { name: "Mexico City", h1: "What to do in Mexico City", term: "what to do in mexico city", intro: "Guides to explore Mexico City: walking tours, guided visits and how to get around.", commercial: "See experiences in Mexico City" },
  argentina: { name: "Argentina from Mexico", h1: "Traveling to Argentina from Mexico", term: "travel to argentina from mexico", intro: "Guides to prepare your trip to Argentina from Mexico: requirements, budget, Buenos Aires, Patagonia and Iguazu.", commercial: "See experiences in Argentina" },
  brasil: { name: "Brazil from Mexico", h1: "Traveling to Brazil from Mexico", term: "travel to brazil from mexico", intro: "Guides to prepare your trip to Brazil from Mexico: requirements, vaccines, Rio de Janeiro, Sao Paulo and Iguazu.", commercial: "See experiences in Brazil" },
  chile: { name: "Chile from Mexico", h1: "Traveling to Chile from Mexico", term: "travel to chile from mexico", intro: "Guides to prepare your trip to Chile from Mexico: requirements, Santiago, Atacama and Patagonia.", commercial: "See experiences in Chile" },
  ecuador: { name: "Ecuador and Galapagos", h1: "Traveling to Ecuador from Mexico", term: "travel to ecuador from mexico", intro: "Guides to prepare your trip to Ecuador from Mexico: requirements, Quito, Galapagos and altitude.", commercial: "See experiences in Ecuador" },
  "caribe-mexicano": { name: "Mexican Caribbean", h1: "What to do in Cancun and the Mexican Caribbean", term: "what to do in cancun", intro: "Guides to Cancun, Tulum and Cozumel: tours, cenotes, archaeological sites and how to choose.", commercial: "See experiences in Cancun" },
  "free-tours": { name: "Free tours", h1: "What a free tour is and how it works", term: "what is a free tour", intro: "How free tours work: booking, tipping the guide and what to expect.", commercial: "See guided tours" },
};

// REQ-11520
const PILLAR_PT: PillarCopy = {
  china: { name: "China a partir do México", h1: "Viajar para a China a partir do México", term: "viajar para a china a partir do mexico", intro: "Guias para preparar sua viagem à China a partir do México: documentos, pagamentos, conexão, roteiros e temporadas.", commercial: "Ver viagens à China" },
  peru: { name: "Peru e Machu Picchu", h1: "Viajar para o Peru a partir do México", term: "viajar para o peru a partir do mexico", intro: "Guias para preparar sua viagem ao Peru a partir do México: como chegar a Machu Picchu, ingressos, altitude e roteiros.", commercial: "Ver viagens ao Peru" },
  colombia: { name: "Colômbia a partir do México", h1: "Viajar para a Colômbia a partir do México", term: "viajar para a colombia a partir do mexico", intro: "Guias para preparar sua viagem à Colômbia a partir do México: requisitos, orçamento e roteiros.", commercial: "Ver viagens à Colômbia" },
  europa: { name: "Europa, primeira viagem", h1: "Viajar para a Europa a partir do México", term: "viajar para a europa a partir do mexico", intro: "Guias para sua primeira viagem à Europa a partir do México: requisitos, quais cidades escolher e como percorrê-las.", commercial: "Ver passeios na Europa" },
  mexico: { name: "Cidade do México", h1: "O que fazer na Cidade do México", term: "o que fazer na cidade do mexico", intro: "Guias para explorar a Cidade do México: passeios a pé, visitas guiadas e como se locomover.", commercial: "Ver experiências na Cidade do México" },
  argentina: { name: "Argentina a partir do México", h1: "Viajar para a Argentina a partir do México", term: "viajar para a argentina a partir do mexico", intro: "Guias para preparar sua viagem à Argentina a partir do México: requisitos, orçamento, Buenos Aires, Patagônia e Iguaçu.", commercial: "Ver experiências na Argentina" },
  brasil: { name: "Brasil a partir do México", h1: "Viajar para o Brasil a partir do México", term: "viajar para o brasil a partir do mexico", intro: "Guias para preparar sua viagem ao Brasil a partir do México: requisitos, vacinas, Rio de Janeiro, São Paulo e Iguaçu.", commercial: "Ver experiências no Brasil" },
  chile: { name: "Chile a partir do México", h1: "Viajar para o Chile a partir do México", term: "viajar para o chile a partir do mexico", intro: "Guias para preparar sua viagem ao Chile a partir do México: requisitos, Santiago, Atacama e Patagônia.", commercial: "Ver experiências no Chile" },
  ecuador: { name: "Equador e Galápagos", h1: "Viajar para o Equador a partir do México", term: "viajar para o equador a partir do mexico", intro: "Guias para preparar sua viagem ao Equador a partir do México: requisitos, Quito, Galápagos e altitude.", commercial: "Ver experiências no Equador" },
  "caribe-mexicano": { name: "Caribe mexicano", h1: "O que fazer em Cancún e no Caribe mexicano", term: "o que fazer em cancun", intro: "Guias de Cancún, Tulum e Cozumel: passeios, cenotes, sítios arqueológicos e como escolher.", commercial: "Ver experiências em Cancún" },
  "free-tours": { name: "Free tours", h1: "O que é um free tour e como funciona", term: "o que e um free tour", intro: "Como funcionam os free tours: reserva, gorjeta ao guia e o que esperar.", commercial: "Ver visitas guiadas" },
};
const PILLAR_FR: PillarCopy = {
  china: { name: "La Chine depuis le Mexique", h1: "Voyager en Chine depuis le Mexique", term: "voyager en chine depuis le mexique", intro: "Guides pour préparer votre voyage en Chine depuis le Mexique : documents, paiements, connexion, itinéraires et saisons.", commercial: "Voir les voyages en Chine" },
  peru: { name: "Pérou et Machu Picchu", h1: "Voyager au Pérou depuis le Mexique", term: "voyager au perou depuis le mexique", intro: "Guides pour préparer votre voyage au Pérou depuis le Mexique : accès au Machu Picchu, billets, altitude et itinéraires.", commercial: "Voir les voyages au Pérou" },
  colombia: { name: "La Colombie depuis le Mexique", h1: "Voyager en Colombie depuis le Mexique", term: "voyager en colombie depuis le mexique", intro: "Guides pour préparer votre voyage en Colombie depuis le Mexique : formalités, budget et itinéraires.", commercial: "Voir les voyages en Colombie" },
  europa: { name: "Europe, premier voyage", h1: "Voyager en Europe depuis le Mexique", term: "voyager en europe depuis le mexique", intro: "Guides pour votre premier voyage en Europe depuis le Mexique : formalités, quelles villes choisir et comment les parcourir.", commercial: "Voir les visites en Europe" },
  mexico: { name: "Mexico", h1: "Que faire à Mexico", term: "que faire a mexico", intro: "Guides pour découvrir Mexico : visites à pied, visites guidées et comment se déplacer.", commercial: "Voir les expériences à Mexico" },
  argentina: { name: "L'Argentine depuis le Mexique", h1: "Voyager en Argentine depuis le Mexique", term: "voyager en argentine depuis le mexique", intro: "Guides pour préparer votre voyage en Argentine depuis le Mexique : formalités, budget, Buenos Aires, Patagonie et Iguazú.", commercial: "Voir les expériences en Argentine" },
  brasil: { name: "Le Brésil depuis le Mexique", h1: "Voyager au Brésil depuis le Mexique", term: "voyager au bresil depuis le mexique", intro: "Guides pour préparer votre voyage au Brésil depuis le Mexique : formalités, vaccins, Rio de Janeiro, São Paulo et Iguazú.", commercial: "Voir les expériences au Brésil" },
  chile: { name: "Le Chili depuis le Mexique", h1: "Voyager au Chili depuis le Mexique", term: "voyager au chili depuis le mexique", intro: "Guides pour préparer votre voyage au Chili depuis le Mexique : formalités, Santiago, Atacama et Patagonie.", commercial: "Voir les expériences au Chili" },
  ecuador: { name: "Équateur et Galápagos", h1: "Voyager en Équateur depuis le Mexique", term: "voyager en equateur depuis le mexique", intro: "Guides pour préparer votre voyage en Équateur depuis le Mexique : formalités, Quito, Galápagos et altitude.", commercial: "Voir les expériences en Équateur" },
  "caribe-mexicano": { name: "Caraïbes mexicaines", h1: "Que faire à Cancún et dans les Caraïbes mexicaines", term: "que faire a cancun", intro: "Guides de Cancún, Tulum et Cozumel : excursions, cénotes, sites archéologiques et comment choisir.", commercial: "Voir les expériences à Cancún" },
  "free-tours": { name: "Free tours", h1: "Qu'est-ce qu'un free tour et comment ça marche", term: "qu est ce qu un free tour", intro: "Comment fonctionnent les free tours : réservation, pourboire au guide et à quoi s'attendre.", commercial: "Voir les visites guidées" },
};
const PILLAR_DE: PillarCopy = {
  china: { name: "China ab Mexiko", h1: "Reisen nach China ab Mexiko", term: "reise nach china ab mexiko", intro: "Ratgeber für Ihre Reise nach China ab Mexiko: Dokumente, Zahlungen, Internet, Routen und Reisezeiten.", commercial: "Reisen nach China ansehen" },
  peru: { name: "Peru und Machu Picchu", h1: "Reisen nach Peru ab Mexiko", term: "reise nach peru ab mexiko", intro: "Ratgeber für Ihre Reise nach Peru ab Mexiko: Anreise nach Machu Picchu, Tickets, Höhe und Routen.", commercial: "Reisen nach Peru ansehen" },
  colombia: { name: "Kolumbien ab Mexiko", h1: "Reisen nach Kolumbien ab Mexiko", term: "reise nach kolumbien ab mexiko", intro: "Ratgeber für Ihre Reise nach Kolumbien ab Mexiko: Einreise, Budget und Routen.", commercial: "Reisen nach Kolumbien ansehen" },
  europa: { name: "Europa, erste Reise", h1: "Reisen nach Europa ab Mexiko", term: "reise nach europa ab mexiko", intro: "Ratgeber für Ihre erste Europareise ab Mexiko: Einreise, welche Städte und wie Sie sie erkunden.", commercial: "Touren in Europa ansehen" },
  mexico: { name: "Mexiko-Stadt", h1: "Was man in Mexiko-Stadt unternehmen kann", term: "was tun in mexiko stadt", intro: "Ratgeber für Mexiko-Stadt: Stadtrundgänge, Führungen und wie Sie sich fortbewegen.", commercial: "Erlebnisse in Mexiko-Stadt ansehen" },
  argentina: { name: "Argentinien ab Mexiko", h1: "Reisen nach Argentinien ab Mexiko", term: "reise nach argentinien ab mexiko", intro: "Ratgeber für Ihre Reise nach Argentinien ab Mexiko: Einreise, Budget, Buenos Aires, Patagonien und Iguazú.", commercial: "Erlebnisse in Argentinien ansehen" },
  brasil: { name: "Brasilien ab Mexiko", h1: "Reisen nach Brasilien ab Mexiko", term: "reise nach brasilien ab mexiko", intro: "Ratgeber für Ihre Reise nach Brasilien ab Mexiko: Einreise, Impfungen, Rio de Janeiro, São Paulo und Iguazú.", commercial: "Erlebnisse in Brasilien ansehen" },
  chile: { name: "Chile ab Mexiko", h1: "Reisen nach Chile ab Mexiko", term: "reise nach chile ab mexiko", intro: "Ratgeber für Ihre Reise nach Chile ab Mexiko: Einreise, Santiago, Atacama und Patagonien.", commercial: "Erlebnisse in Chile ansehen" },
  ecuador: { name: "Ecuador und Galápagos", h1: "Reisen nach Ecuador ab Mexiko", term: "reise nach ecuador ab mexiko", intro: "Ratgeber für Ihre Reise nach Ecuador ab Mexiko: Einreise, Quito, Galápagos und Höhe.", commercial: "Erlebnisse in Ecuador ansehen" },
  "caribe-mexicano": { name: "Mexikanische Karibik", h1: "Was man in Cancún und der mexikanischen Karibik unternehmen kann", term: "was tun in cancun", intro: "Ratgeber zu Cancún, Tulum und Cozumel: Touren, Cenoten, archäologische Stätten und wie Sie wählen.", commercial: "Erlebnisse in Cancún ansehen" },
  "free-tours": { name: "Free Tours", h1: "Was ist eine Free Tour und wie funktioniert sie", term: "was ist eine free tour", intro: "Wie Free Tours funktionieren: Buchung, Trinkgeld für den Guide und was Sie erwartet.", commercial: "Führungen ansehen" },
};
const PILLAR_IT: PillarCopy = {
  china: { name: "La Cina dal Messico", h1: "Viaggiare in Cina dal Messico", term: "viaggiare in cina dal messico", intro: "Guide per preparare il tuo viaggio in Cina dal Messico: documenti, pagamenti, connessione, itinerari e stagioni.", commercial: "Vedi i viaggi in Cina" },
  peru: { name: "Perù e Machu Picchu", h1: "Viaggiare in Perù dal Messico", term: "viaggiare in peru dal messico", intro: "Guide per preparare il tuo viaggio in Perù dal Messico: come arrivare a Machu Picchu, biglietti, altitudine e itinerari.", commercial: "Vedi i viaggi in Perù" },
  colombia: { name: "La Colombia dal Messico", h1: "Viaggiare in Colombia dal Messico", term: "viaggiare in colombia dal messico", intro: "Guide per preparare il tuo viaggio in Colombia dal Messico: requisiti, budget e itinerari.", commercial: "Vedi i viaggi in Colombia" },
  europa: { name: "Europa, primo viaggio", h1: "Viaggiare in Europa dal Messico", term: "viaggiare in europa dal messico", intro: "Guide per il tuo primo viaggio in Europa dal Messico: requisiti, quali città scegliere e come visitarle.", commercial: "Vedi i tour in Europa" },
  mexico: { name: "Città del Messico", h1: "Cosa fare a Città del Messico", term: "cosa fare a citta del messico", intro: "Guide per visitare Città del Messico: tour a piedi, visite guidate e come spostarsi.", commercial: "Vedi le esperienze a Città del Messico" },
  argentina: { name: "L'Argentina dal Messico", h1: "Viaggiare in Argentina dal Messico", term: "viaggiare in argentina dal messico", intro: "Guide per preparare il tuo viaggio in Argentina dal Messico: requisiti, budget, Buenos Aires, Patagonia e Iguazú.", commercial: "Vedi le esperienze in Argentina" },
  brasil: { name: "Il Brasile dal Messico", h1: "Viaggiare in Brasile dal Messico", term: "viaggiare in brasile dal messico", intro: "Guide per preparare il tuo viaggio in Brasile dal Messico: requisiti, vaccini, Rio de Janeiro, San Paolo e Iguazú.", commercial: "Vedi le esperienze in Brasile" },
  chile: { name: "Il Cile dal Messico", h1: "Viaggiare in Cile dal Messico", term: "viaggiare in cile dal messico", intro: "Guide per preparare il tuo viaggio in Cile dal Messico: requisiti, Santiago, Atacama e Patagonia.", commercial: "Vedi le esperienze in Cile" },
  ecuador: { name: "Ecuador e Galápagos", h1: "Viaggiare in Ecuador dal Messico", term: "viaggiare in ecuador dal messico", intro: "Guide per preparare il tuo viaggio in Ecuador dal Messico: requisiti, Quito, Galápagos e altitudine.", commercial: "Vedi le esperienze in Ecuador" },
  "caribe-mexicano": { name: "Caraibi messicani", h1: "Cosa fare a Cancún e nei Caraibi messicani", term: "cosa fare a cancun", intro: "Guide su Cancún, Tulum e Cozumel: tour, cenote, siti archeologici e come scegliere.", commercial: "Vedi le esperienze a Cancún" },
  "free-tours": { name: "Free tour", h1: "Cos'è un free tour e come funziona", term: "cos e un free tour", intro: "Come funzionano i free tour: prenotazione, mancia alla guida e cosa aspettarsi.", commercial: "Vedi le visite guidate" },
};
const PILLAR_COPY: Record<BlogTranslation, PillarCopy> = { en: PILLAR_EN, pt: PILLAR_PT, fr: PILLAR_FR, de: PILLAR_DE, it: PILLAR_IT };

// REQ-3451, REQ-11520
export function pillarIn(p: Pillar, lang: string): Pillar {
  const e = isTranslation(lang) ? PILLAR_COPY[lang][p.slug] : undefined;
  return e ? { ...p, name: e.name, h1: e.h1, term: e.term, intro: e.intro, commercial: { ...p.commercial, label: e.commercial } } : p;
}

interface BlogLabelSet {
  draft: string; all: string; home: string; blog: string; updated: string; minutes: string; share: string;
  brief: string; toc: string; caseIllustrative: string; caseReal: string; caseAria: string;
  source: string; checked: string; swipe: string; faq: string; how: string; ctaTitle: string; ctaText: string;
  more: string; guide: string; keepReading: string; prev: string; next: string; explore: string;
  waText: (title: string) => string; indexLead: string; indexDescription: string;
  filter: string; pillarPosts: string; cityGuides: string; pillarTitle: (h1: string) => string; inLanguage: string;
}

const LABELS: Record<BlogLang, BlogLabelSet> = {
  es: {
    draft: "BORRADOR · No publicado. Solo se ve en el preview (BLOG_SHOW_DRAFTS) y no se indexa.",
    all: "← Todos los artículos", home: "Inicio", blog: "Blog", updated: "Actualizado", minutes: "min de lectura", share: "Compartir",
    brief: "En breve", toc: "En esta página", caseIllustrative: "Ejemplo ilustrativo", caseReal: "Un caso", caseAria: "Caso",
    source: "Fuente", checked: "consultada el", swipe: "Desliza la tabla →", faq: "Preguntas frecuentes", how: "Cómo lo sabemos",
    ctaTitle: "Te armamos tu viaje.", ctaText: "Cuéntanos a dónde vas y cuántos días tienes. Mila, nuestra asistente con IA, te propone tours y horarios a tu medida.",
    more: "Más del blog", guide: "Guía", keepReading: "Sigue leyendo", prev: "← Anterior", next: "Siguiente →", explore: "Explora por destino",
    waText: (title: string) => `Hola Travel Puzzle, leí «${title}» y quiero ayuda con mi viaje.`,
    indexLead: "Guías para preparar tu viaje desde México.",
    indexDescription: "Guías de Travel Puzzle para preparar tu viaje desde México: documentos, rutas, temporadas y cómo moverte en tu destino.",
    filter: "Filtrar por destino", pillarPosts: "Artículos de esta guía", cityGuides: "Guías de ciudad", pillarTitle: (h1: string) => `${h1}: guía`, inLanguage: "es-MX",
  },
  en: {
    draft: "DRAFT · Not published. Only visible in the preview (BLOG_SHOW_DRAFTS) and not indexed.",
    all: "← All articles", home: "Home", blog: "Blog", updated: "Updated", minutes: "min read", share: "Share",
    brief: "In short", toc: "On this page", caseIllustrative: "Illustrative example", caseReal: "A case", caseAria: "Case",
    source: "Source", checked: "checked on", swipe: "Swipe the table →", faq: "Frequently asked questions", how: "How we know",
    ctaTitle: "We'll put your trip together.", ctaText: "Tell us where you're going and how many days you have. Mila, our AI assistant, will suggest tours and times that suit you.",
    more: "More from the blog", guide: "Guide", keepReading: "Keep reading", prev: "← Previous", next: "Next →", explore: "Explore by destination",
    waText: (title: string) => `Hi Travel Puzzle, I read «${title}» and I'd like help with my trip.`,
    indexLead: "Guides to prepare your trip from Mexico.",
    indexDescription: "Travel Puzzle guides to prepare your trip from Mexico: documents, routes, seasons and how to get around at your destination.",
    filter: "Filter by destination", pillarPosts: "Articles in this guide", cityGuides: "City guides", pillarTitle: (h1: string) => `${h1}: guide`, inLanguage: "en-US",
  },
  // REQ-11520
  pt: {
    draft: "RASCUNHO · Não publicado. Só aparece no preview (BLOG_SHOW_DRAFTS) e não é indexado.",
    all: "← Todos os artigos", home: "Início", blog: "Blog", updated: "Atualizado", minutes: "min de leitura", share: "Compartilhar",
    brief: "Em resumo", toc: "Nesta página", caseIllustrative: "Exemplo ilustrativo", caseReal: "Um caso", caseAria: "Caso",
    source: "Fonte", checked: "consultada em", swipe: "Deslize a tabela →", faq: "Perguntas frequentes", how: "Como sabemos",
    ctaTitle: "Montamos sua viagem.", ctaText: "Conte para onde vai e quantos dias tem. A Mila, nossa assistente com IA, sugere passeios e horários sob medida.",
    more: "Mais do blog", guide: "Guia", keepReading: "Continue lendo", prev: "← Anterior", next: "Próximo →", explore: "Explore por destino",
    waText: (title: string) => `Olá Travel Puzzle, li «${title}» e quero ajuda com minha viagem.`,
    indexLead: "Guias para preparar sua viagem a partir do México.",
    indexDescription: "Guias da Travel Puzzle para preparar sua viagem a partir do México: documentos, roteiros, temporadas e como se locomover no destino.",
    filter: "Filtrar por destino", pillarPosts: "Artigos deste guia", cityGuides: "Guias de cidade", pillarTitle: (h1: string) => `${h1}: guia`, inLanguage: "pt-BR",
  },
  fr: {
    draft: "BROUILLON · Non publié. Visible uniquement dans le preview (BLOG_SHOW_DRAFTS) et non indexé.",
    all: "← Tous les articles", home: "Accueil", blog: "Blog", updated: "Mis à jour", minutes: "min de lecture", share: "Partager",
    brief: "En bref", toc: "Sur cette page", caseIllustrative: "Exemple illustratif", caseReal: "Un cas", caseAria: "Cas",
    source: "Source", checked: "consultée le", swipe: "Faites glisser le tableau →", faq: "Questions fréquentes", how: "Comment nous le savons",
    ctaTitle: "Nous organisons votre voyage.", ctaText: "Dites-nous où vous allez et combien de jours vous avez. Mila, notre assistante IA, vous propose des visites et des horaires sur mesure.",
    more: "Plus du blog", guide: "Guide", keepReading: "Continuer la lecture", prev: "← Précédent", next: "Suivant →", explore: "Explorer par destination",
    waText: (title: string) => `Bonjour Travel Puzzle, j'ai lu « ${title} » et je voudrais de l'aide pour mon voyage.`,
    indexLead: "Guides pour préparer votre voyage depuis le Mexique.",
    indexDescription: "Guides Travel Puzzle pour préparer votre voyage depuis le Mexique : documents, itinéraires, saisons et comment se déplacer sur place.",
    filter: "Filtrer par destination", pillarPosts: "Articles de ce guide", cityGuides: "Guides de ville", pillarTitle: (h1: string) => `${h1} : guide`, inLanguage: "fr-FR",
  },
  de: {
    draft: "ENTWURF · Nicht veröffentlicht. Nur im Preview sichtbar (BLOG_SHOW_DRAFTS) und nicht indexiert.",
    all: "← Alle Artikel", home: "Startseite", blog: "Blog", updated: "Aktualisiert", minutes: "Min. Lesezeit", share: "Teilen",
    brief: "Kurz gesagt", toc: "Auf dieser Seite", caseIllustrative: "Anschauliches Beispiel", caseReal: "Ein Fall", caseAria: "Fall",
    source: "Quelle", checked: "abgerufen am", swipe: "Tabelle wischen →", faq: "Häufige Fragen", how: "Woher wir das wissen",
    ctaTitle: "Wir stellen Ihre Reise zusammen.", ctaText: "Sagen Sie uns, wohin Sie reisen und wie viele Tage Sie haben. Mila, unsere KI-Assistentin, schlägt Ihnen passende Touren und Zeiten vor.",
    more: "Mehr aus dem Blog", guide: "Ratgeber", keepReading: "Weiterlesen", prev: "← Zurück", next: "Weiter →", explore: "Nach Reiseziel entdecken",
    waText: (title: string) => `Hallo Travel Puzzle, ich habe „${title}“ gelesen und möchte Hilfe bei meiner Reise.`,
    indexLead: "Ratgeber für Ihre Reise ab Mexiko.",
    indexDescription: "Ratgeber von Travel Puzzle für Ihre Reise ab Mexiko: Dokumente, Routen, Reisezeiten und wie Sie sich vor Ort fortbewegen.",
    filter: "Nach Reiseziel filtern", pillarPosts: "Artikel dieses Ratgebers", cityGuides: "Stadtführer", pillarTitle: (h1: string) => `${h1}: Ratgeber`, inLanguage: "de-DE",
  },
  it: {
    draft: "BOZZA · Non pubblicato. Visibile solo nel preview (BLOG_SHOW_DRAFTS) e non indicizzato.",
    all: "← Tutti gli articoli", home: "Home", blog: "Blog", updated: "Aggiornato", minutes: "min di lettura", share: "Condividi",
    brief: "In breve", toc: "In questa pagina", caseIllustrative: "Esempio illustrativo", caseReal: "Un caso", caseAria: "Caso",
    source: "Fonte", checked: "consultata il", swipe: "Scorri la tabella →", faq: "Domande frequenti", how: "Come lo sappiamo",
    ctaTitle: "Organizziamo il tuo viaggio.", ctaText: "Raccontaci dove vai e quanti giorni hai. Mila, la nostra assistente con IA, ti propone tour e orari su misura.",
    more: "Altro dal blog", guide: "Guida", keepReading: "Continua a leggere", prev: "← Precedente", next: "Successivo →", explore: "Esplora per destinazione",
    waText: (title: string) => `Ciao Travel Puzzle, ho letto «${title}» e vorrei aiuto con il mio viaggio.`,
    indexLead: "Guide per preparare il tuo viaggio dal Messico.",
    indexDescription: "Guide di Travel Puzzle per preparare il tuo viaggio dal Messico: documenti, itinerari, stagioni e come spostarsi a destinazione.",
    filter: "Filtra per destinazione", pillarPosts: "Articoli di questa guida", cityGuides: "Guide delle città", pillarTitle: (h1: string) => `${h1}: guida`, inLanguage: "it-IT",
  },
};
export type BlogLabels = BlogLabelSet;

// REQ-3450, REQ-11520
export const blogLabels = (lang: string): BlogLabels => LABELS[(isTranslation(lang) ? lang : "es") as BlogLang];

/** REQ-3450, REQ-11520: idiomas en los que existe una página del blog con estas entradas (al menos una en ese idioma). */
export function blogLangs(posts: Post[]): BlogLang[] {
  if (!posts.length) return [];
  return ["es", ...BLOG_TRANSLATIONS.filter((l) => posts.some((p) => p[l]))];
}
/** REQ-12050: un pilar siempre existe en español: tiene artículos o su guía. */
export const pilarLangs = (posts: Post[]): BlogLang[] => (posts.length ? blogLangs(posts) : ["es"]);
