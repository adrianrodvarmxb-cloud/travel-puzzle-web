/**
 * REQ-11609 (PO, tarjeta «¿Qué secciones le damos a Google para los enlaces bajo Travel Puzzle?», 18-12-2026: «Si regiones
 * 3 regiones las más buscadas»): páginas de región como Mega Travel («Viajes a Europa desde México»), en el menú, para
 * que Google las use como enlaces bajo el nombre. Las tres más buscadas desde México: Europa, Sudamérica y Asia (con
 * Medio Oriente, el mismo grupo que /destinos). Cada una es un continente de `@/home/lib/continents`.
 * REQ-11610 («agrega destinos específicos de alto impacto que no sean tan usuales»): lista curada de ciudades que ya
 * tienen página; solo se pintan las que existen en el árbol.
 * Puro.
 */
import { continentOf, type Continent } from "@/home/lib/continents";
import type { SupportedLanguage } from "@/types";

export type RegionSlug = "europa" | "sudamerica" | "asia";
type Txt = Record<SupportedLanguage, string>;
export interface Region { slug: RegionSlug; continent: Continent; nav: Txt; h1: Txt; pillars: string[] }

// REQ-11609
export const REGIONES: readonly Region[] = [
  {
    slug: "europa", continent: "europa", pillars: ["europa"],
    nav: { es: "Europa", en: "Europe", pt: "Europa", fr: "Europe", de: "Europa", it: "Europa" },
    h1: { es: "Viajes a Europa desde México", en: "Trips to Europe", pt: "Viagens para a Europa", fr: "Voyages en Europe", de: "Reisen nach Europa", it: "Viaggi in Europa" },
  },
  {
    slug: "sudamerica", continent: "america-sur", pillars: ["peru", "colombia", "argentina", "brasil", "chile", "ecuador"],
    nav: { es: "Sudamérica", en: "South America", pt: "América do Sul", fr: "Amérique du Sud", de: "Südamerika", it: "Sud America" },
    h1: { es: "Viajes a Sudamérica desde México", en: "Trips to South America", pt: "Viagens para a América do Sul", fr: "Voyages en Amérique du Sud", de: "Reisen nach Südamerika", it: "Viaggi in Sud America" },
  },
  {
    slug: "asia", continent: "asia", pillars: ["china"],
    nav: { es: "Asia", en: "Asia", pt: "Ásia", fr: "Asie", de: "Asien", it: "Asia" },
    h1: { es: "Viajes a Asia y Medio Oriente desde México", en: "Trips to Asia and the Middle East", pt: "Viagens para a Ásia e o Oriente Médio", fr: "Voyages en Asie et au Moyen-Orient", de: "Reisen nach Asien und in den Nahen Osten", it: "Viaggi in Asia e Medio Oriente" },
  },
];

export const regionPath = (r: Pick<Region, "slug">) => `/destinos/${r.slug}`;
// REQ-11609: los países usan su código ISO de 2 letras; una región nunca choca con un país.
export const regionBySlug = (slug: string): Region | null => REGIONES.find((r) => r.slug === slug) ?? null;

// REQ-11955: la región con página de un país (null: África, Oceanía, Norteamérica) y la de una guía pilar del blog.
export const regionDePais = (iso: string): Region | null => REGIONES.find((r) => r.continent === continentOf(iso)) ?? null;
export const regionDePilar = (slug: string): Region | null => REGIONES.find((r) => r.pillars.includes(slug)) ?? null;

const L = (t: Txt, lang: string) => t[lang as SupportedLanguage] ?? t.en;

// REQ-11609: título para Google con la búsqueda primero; si no cabe en 60 con «: circuitos y tours», va sin eso.
export function regionTitle(r: Region, lang: string): string {
  const brand = " | Travel Puzzle";
  const largo = lang === "es" ? `${r.h1.es}: circuitos y tours${brand}` : `${L(r.h1, lang)}${brand}`;
  return largo.length <= 60 ? largo : `${L(r.h1, lang)}${brand}`;
}

const DESC: Txt = {
  es: "{h1}: circuitos, tours, free tours y traslados en {paises}, con precio final en pesos y la ayuda de Mila, asistente con IA, por WhatsApp.",
  en: "{h1}: tours, multi-day tours, free tours and transfers in {paises}, with Mila, our AI assistant, on WhatsApp.",
  pt: "{h1}: circuitos, passeios, free tours e traslados em {paises}, com a Mila, assistente com IA, pelo WhatsApp.",
  fr: "{h1} : circuits, visites, free tours et transferts en {paises}, avec Mila, assistante IA, sur WhatsApp.",
  de: "{h1}: Rundreisen, Touren, Free Tours und Transfers in {paises}, mit Mila, der KI-Assistentin, auf WhatsApp.",
  it: "{h1}: tour, circuiti, free tour e trasferimenti in {paises}, con Mila, assistente con IA, su WhatsApp.",
};
// REQ-11609
// REQ-12247: fuera del español, los países van entre paréntesis («en Japon», «in Vereinigte Staaten» no concuerdan).
export const regionDescription = (r: Region, lang: string, paises: string) =>
  (lang === "es" ? L(DESC, lang) : L(DESC, lang).replace(/ (?:em|en|in) \{paises\}/, " ({paises})")).replace("{h1}", L(r.h1, lang)).replace("{paises}", paises);
export const regionNav = (r: Region, lang: string) => L(r.nav, lang);
export const regionH1 = (r: Region, lang: string) => L(r.h1, lang);

const COPY: Record<SupportedLanguage, { sorprenden: string; sorprendenSub: string; buscados: string; paises: string }> = {
  es: { sorprenden: "Destinos que sorprenden", sorprendenSub: "Lugares poco comunes que valen el viaje", buscados: "Los más buscados", paises: "Países" },
  en: { sorprenden: "Destinations that surprise", sorprendenSub: "Less usual places worth the trip", buscados: "Most searched", paises: "Countries" },
  pt: { sorprenden: "Destinos que surpreendem", sorprendenSub: "Lugares pouco comuns que valem a viagem", buscados: "Os mais buscados", paises: "Países" },
  fr: { sorprenden: "Destinations qui surprennent", sorprendenSub: "Des lieux moins connus qui valent le voyage", buscados: "Les plus recherchés", paises: "Pays" },
  de: { sorprenden: "Überraschende Reiseziele", sorprendenSub: "Weniger bekannte Orte, die die Reise wert sind", buscados: "Am meisten gesucht", paises: "Länder" },
  it: { sorprenden: "Destinazioni che sorprendono", sorprendenSub: "Luoghi meno comuni che valgono il viaggio", buscados: "I più cercati", paises: "Paesi" },
};
export const regionCopy = (lang: string) => COPY[lang as SupportedLanguage] ?? COPY.en;

/**
 * REQ-11610: destinos de alto impacto poco usuales (como los «Destinos que sorprenden» de los referentes), en orden.
 * `path` = `pais/ciudad` de su página. En la región solo salen las que existen en el árbol (regionHub).
 * shortcut: el pie usa estos nombres fijos (no lee la base en cada página); si una ciudad sale del catálogo, quitarla aquí.
 */
export const ALTO_IMPACTO: readonly { path: string; es: string; en: string }[] = [
  { path: "ec/islas-galapagos", es: "Islas Galápagos", en: "Galápagos Islands" },
  { path: "bo/uyuni", es: "Salar de Uyuni", en: "Uyuni Salt Flat" },
  { path: "cl/san-pedro-de-atacama", es: "San Pedro de Atacama", en: "San Pedro de Atacama" },
  { path: "ar/ushuaia", es: "Ushuaia", en: "Ushuaia" },
  { path: "is/reikiavik", es: "Reikiavik", en: "Reykjavik" },
  { path: "jp/kioto", es: "Kioto", en: "Kyoto" },
  { path: "hr/dubrovnik", es: "Dubrovnik", en: "Dubrovnik" },
  { path: "cn/pekin", es: "Pekín", en: "Beijing" },
  { path: "ma/marrakech", es: "Marrakech", en: "Marrakesh" },
];
export const ALTO_IMPACTO_PATHS = ALTO_IMPACTO.map((d) => d.path);

// REQ-11609: enlaces del menú a las tres regiones.
export const regionLinks = (lang: string) => REGIONES.map((r) => ({ href: regionPath(r), label: regionNav(r, lang) }));
// REQ-11610: los primeros 6 en la columna «Destinos que sorprenden» del pie.
export const altoImpactoLinks = (lang: string) => ALTO_IMPACTO.slice(0, 6).map((d) => ({ href: `/destinos/${d.path}`, label: lang === "es" ? d.es : d.en }));
