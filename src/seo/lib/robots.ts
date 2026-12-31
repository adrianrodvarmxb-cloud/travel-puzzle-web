/**
 * robots.txt y llms.txt. Puros. Las páginas que no se indexan van con noindex (REQ-089); robots.txt solo bloquea rutas
 * sin valor para buscar (REQ-11030). llms.txt no copia textos de FREETOUR ni lo nombra.
 */
import { ROUTES } from "@/destinations/lib/routes";
import { PRIMERA_PIEZA_LABEL } from "@/tours/lib/menu";
import { catalogName } from "@/tours/lib/catalog-name";
import { LOCALES } from "@/i18n/lib/locales";

export const AI_SEARCH_BOTS = ["OAI-SearchBot", "ChatGPT-User", "PerplexityBot", "Claude-SearchBot", "Claude-User"] as const;
// REQ-11741: abren un enlace porque una persona lo pidió; no indexan. ChatGPT pone utm_source=chatgpt.com en sus enlaces.
export const PERSONA_BOTS: readonly string[] = ["ChatGPT-User", "Claude-User"];

/**
 * REQ-11030 (PO, 5-12-2026: «Como los referentes»; reemplaza el «sin Disallow» de REQ-103): como Civitatis, GetYourGuide y
 * Viator, se bloquea solo lo que no sirve para buscar: lo técnico, la cuenta del cliente, las confirmaciones, el paso de
 * reserva, el carrito y los parámetros de seguimiento. Fichas, destinos, listados, blog y guías siguen abiertos (REQ-585).
 */
const BLOQUEADAS = ["/api/", "/admin/", "/mi-cuenta", "/reserva/", "/itinerario/", "/reservar", "/events/", "/arma-tu-viaje"];
const PARAMETROS = ["utm_", "gclid=", "fbclid="];

/**
 * REQ-11467 (INC-038): los lectores de vista previa de enlaces (Facebook, WhatsApp, LinkedIn, X, Telegram, Slack) sí
 * leen las URL con utm, gclid o fbclid: los posts de redes llevan utm y, con «Disallow: /*?*utm_», Facebook armaba la
 * tarjeta sin imagen ni título (6–16 dic 2026). Tienen su propio grupo, con los mismos bloqueos menos los parámetros.
 */
export const LINK_PREVIEW_BOTS = ["facebookexternalhit", "Facebot", "meta-externalfetcher", "WhatsApp", "LinkedInBot", "Twitterbot", "TelegramBot", "Slackbot-LinkExpanding"] as const;

// REQ-11030 REQ-11467
export function disallowLines({ conParametros = true }: { conParametros?: boolean } = {}): string[] {
  const conIdioma = LOCALES.filter((l) => l !== "es").flatMap((l) => BLOQUEADAS.filter((p) => !p.startsWith("/api/") && !p.startsWith("/admin/")).map((p) => `/${l}${p}`));
  return [...BLOQUEADAS, ...conIdioma, ...(conParametros ? PARAMETROS.map((q) => `/*?*${q}`) : [])].map((p) => `Disallow: ${p}`);
}

// REQ-103 REQ-585 REQ-11030: Bingbot y Googlebot caen en «*»; los buscadores con IA tienen las mismas reglas (como GetYourGuide).
export function robotsTxt({ sitemapUrl }: { sitemapUrl?: string }): string {
  const groups = ["*", ...AI_SEARCH_BOTS].map((ua) => `User-agent: ${ua}\nAllow: /\n${disallowLines({ conParametros: !PERSONA_BOTS.includes(ua) }).join("\n")}`);
  // REQ-11467: un solo grupo con varios User-agent (RFC 9309 §2.2.1) para los lectores de vista previa.
  const previas = disallowLines({ conParametros: false }).join("\n");
  groups.push(`${LINK_PREVIEW_BOTS.map((ua) => `User-agent: ${ua}`).join("\n")}\nAllow: /\n${previas}`);
  return `${groups.join("\n\n")}\n${sitemapUrl ? `\nSitemap: ${sitemapUrl}\n` : ""}`;
}

// REQ-103: llms.txt con La Primera Pieza y los destinos (formato llmstxt.org).
// REQ-973: «## Blog» con las entradas publicadas más recientes (solo si hay).
// REQ-11282: «## English» con las páginas en inglés que el sitio ya indexa (solo si hay).
// REQ-11611: «## Sobre Travel Puzzle» con las preguntas de marca de /nosotros (qué es, que no es un juego, registro, contacto).
export function llmsTxt({ siteUrl, destinations, pages = [], blog = [], english = [], marca = [], regions = [], secciones = [], pilares = [] }: { siteUrl: string; destinations: { name: string; url: string }[]; pages?: { name: string; url: string }[]; blog?: { name: string; url: string }[]; english?: { name: string; url: string }[]; marca?: { q: string; a: string }[]; regions?: { name: string; url: string }[]; /** REQ-11918 */ secciones?: { name: string; url: string }[]; /** REQ-11918 */ pilares?: { name: string; url: string }[] }): string {
  const site = siteUrl.replace(/\/+$/, "");
  return [
    "# Travel Puzzle",
    "",
    // REQ-11218: con costo primero (hallazgo de la revisión SEO del 17-12-2026, frente #1122).
    "> Agencia de viajes mexicana para quien quiere viajar sin armar todo por su cuenta: compara tours, circuitos, traslados y free tours en todo el mundo con el precio en pesos a la vista, y Mila, asistente con IA, ayuda por WhatsApp a unir las piezas del viaje.",
    "",
    ...(marca.length ? ["## Sobre Travel Puzzle", "", ...marca.map((m) => `- ${m.q} ${m.a}`), ""] : []),
    "## Secciones",
    "",
    `- [Destinos](${site}${ROUTES.destinos}): países y ciudades con sus tours, traslados y free tours.`,
    // REQ-173 + REQ-174: misma etiqueta que el menú; la URL sigue siendo /tours.
    `- [${catalogName("es")}](${site}/tours): buscador de experiencias.`,
    // REQ-11218: los free tours van después de lo con costo; REQ-11250: con la explicación definida.
    `- [${PRIMERA_PIEZA_LABEL}](${site}${ROUTES.primeraPieza}): colección de free tours; reservas sin pagar y al final le das al guía lo que consideres justo.`,
    // REQ-11162: catálogo completo para asistentes de IA.
    ...secciones.map((s) => `- [${s.name}](${s.url})`), // REQ-11918
    `- [Catálogo completo](${site}/llms-full.txt): todas las experiencias por país y ciudad, con tipo, duración, precio «Desde» y el enlace a su ficha, y las páginas de cada atracción y actividad.`,
    `- [Mapa del sitio](${site}/sitemap-index.xml): todas las páginas, con su fecha de actualización.`, // REQ-11754 REQ-12462
    "",
    ...(regions.length ? ["## Regiones", "", ...regions.map((r) => `- [${r.name}](${r.url})`), ""] : []), // REQ-11754
    ...(destinations.length ? ["## Destinos", "", ...destinations.map((d) => `- [${d.name}](${d.url})`), ""] : []),
    // REQ-276: páginas institucionales y blog encendidos.
    ...(pages.length ? ["## Páginas", "", ...pages.map((p) => `- [${p.name}](${p.url})`), ""] : []),
    ...(pilares.length ? ["## Guías para planear", "", ...pilares.map((p) => `- [${p.name}](${p.url})`), ""] : []), // REQ-11918
    ...(blog.length ? ["## Blog", "", ...blog.map((p) => `- [${p.name}](${p.url})`), ""] : []),
    ...(english.length ? ["## English", "", ...english.map((p) => `- [${p.name}](${p.url})`), ""] : []),
  ].join("\n");
}

/**
 * REQ-11282: páginas en inglés para llms.txt, como la sección «## English» de Valor Proyectos. Solo las que existen e
 * indexan en inglés (hreflang es/en): inicio, destinos y experiencias siempre; traslados, blog y guías si existen.
 */
// REQ-11282
export function englishLlmsEntries({ siteUrl, transfers, blog, guides }: { siteUrl: string; transfers: boolean; blog: boolean; guides: boolean }): { name: string; url: string }[] {
  const site = siteUrl.replace(/\/+$/, "");
  return [
    { name: "Home (English)", url: `${site}/en` },
    { name: "Destinations", url: `${site}/en${ROUTES.destinos}` },
    { name: catalogName("en"), url: `${site}/en/tours` },
    ...(transfers ? [{ name: "Transfers", url: `${site}/en/traslados` }] : []),
    ...(blog ? [{ name: "Blog", url: `${site}/en/blog` }] : []),
    ...(guides ? [{ name: "City guides", url: `${site}/en/guias` }] : []),
  ];
}
