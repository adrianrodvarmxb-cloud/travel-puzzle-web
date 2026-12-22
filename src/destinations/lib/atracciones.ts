/**
 * REQ-11579 (G-MX3, PO 18-12-2026: «Sí, solo con 3 o más tours»): página por atracción que junta sus tours, como
 * Civitatis. Lista curada; un tour entra si su título en español o inglés nombra la atracción, de cualquier proveedor.
 * Puro: sale del árbol de destinos en español, sin consultas nuevas.
 */
import type { SupportedLanguage } from "@/types";
import { conCostoPrimero } from "@/tours/lib/orden-origen";
import { indexableProvider } from "@/seo/lib/enrichment";
import { allTours, type CityNode, type CountryNode, type TourCardModel } from "./catalog";
import { cityLangs } from "./locale";

export const ATRACCION_MIN_TOURS = 3;

/** `cerca`: otras ciudades del mismo país cuyos tours también van a la atracción. */
export interface Atraccion { pais: string; ciudad: string; cerca?: readonly string[]; slug: string; es: string; en: string; titulo: RegExp }

export const ATRACCIONES: readonly Atraccion[] = [
  { pais: "mx", ciudad: "san-juan-teotihuacan", cerca: ["ciudad-de-mexico"], slug: "piramides-de-teotihuacan", es: "Pirámides de Teotihuacán", en: "Teotihuacan Pyramids", titulo: /teotihuacan/ },
  { pais: "mx", ciudad: "ciudad-de-mexico", slug: "coyoacan", es: "Coyoacán", en: "Coyoacán", titulo: /coyoacan/ },
  { pais: "mx", ciudad: "ciudad-de-mexico", slug: "chapultepec", es: "Chapultepec", en: "Chapultepec", titulo: /chapultepec/ },
  { pais: "pe", ciudad: "cusco", cerca: ["machu-picchu", "aguas-calientes", "lima"], slug: "machu-picchu", es: "Machu Picchu", en: "Machu Picchu", titulo: /machu ?picchu/ },
  { pais: "co", ciudad: "medellin", slug: "comuna-13", es: "Comuna 13", en: "Comuna 13", titulo: /comuna 13/ },
  { pais: "co", ciudad: "bogota", slug: "catedral-de-sal-de-zipaquira", es: "Catedral de Sal de Zipaquirá", en: "Zipaquirá Salt Cathedral", titulo: /zipaquira/ },
  { pais: "co", ciudad: "bogota", slug: "monserrate", es: "Monserrate", en: "Monserrate", titulo: /monserrate/ },
  { pais: "ar", ciudad: "iguazu", slug: "cataratas-del-iguazu", es: "Cataratas del Iguazú", en: "Iguazu Falls", titulo: /(cataratas|iguazu falls|iguassu falls)/ },
  { pais: "ar", ciudad: "el-calafate", slug: "perito-moreno", es: "Glaciar Perito Moreno", en: "Perito Moreno Glacier", titulo: /perito moreno/ },
  { pais: "ar", ciudad: "ushuaia", slug: "canal-beagle", es: "Canal Beagle", en: "Beagle Channel", titulo: /beagle/ },
  { pais: "ar", ciudad: "buenos-aires", slug: "la-boca", es: "La Boca", en: "La Boca", titulo: /\bla boca\b/ },
  { pais: "ar", ciudad: "buenos-aires", slug: "recoleta", es: "Recoleta", en: "Recoleta", titulo: /recoleta/ },
  { pais: "br", ciudad: "rio-de-janeiro", slug: "cristo-redentor", es: "Cristo Redentor", en: "Christ the Redeemer", titulo: /(cristo redentor|corcovado|christ the redeemer)/ },
  { pais: "es", ciudad: "granada", slug: "alhambra", es: "Alhambra de Granada", en: "Alhambra", titulo: /alhambra/ },
  { pais: "es", ciudad: "granada", slug: "albaicin", es: "Albaicín", en: "Albaicín", titulo: /alba(icin|yzin)/ },
  { pais: "es", ciudad: "barcelona", slug: "sagrada-familia", es: "Sagrada Familia", en: "Sagrada Família", titulo: /sagrada familia/ },
  { pais: "es", ciudad: "barcelona", slug: "barrio-gotico", es: "Barrio Gótico", en: "Gothic Quarter", titulo: /(barrio gotico|gothic quarter)/ },
  { pais: "es", ciudad: "cordoba", slug: "mezquita-de-cordoba", es: "Mezquita de Córdoba", en: "Mosque-Cathedral of Córdoba", titulo: /(mezquita|mosque)/ },
  { pais: "fr", ciudad: "paris", slug: "montmartre", es: "Montmartre", en: "Montmartre", titulo: /montmartre/ },
  { pais: "fr", ciudad: "paris", slug: "torre-eiffel", es: "Torre Eiffel", en: "Eiffel Tower", titulo: /eiffel/ },
  { pais: "it", ciudad: "roma", slug: "coliseo", es: "Coliseo de Roma", en: "Colosseum", titulo: /(coliseo|colosseum)/ },
  { pais: "it", ciudad: "roma", slug: "trastevere", es: "Trastevere", en: "Trastevere", titulo: /trastevere/ },
  { pais: "it", ciudad: "napoles", cerca: ["pompeya", "sorrento", "roma"], slug: "pompeya", es: "Pompeya", en: "Pompeii", titulo: /(pompeya|pompeii)/ },
  { pais: "pt", ciudad: "lisboa", slug: "alfama", es: "Alfama", en: "Alfama", titulo: /\balfama\b/ },
  { pais: "pt", ciudad: "lisboa", slug: "belem", es: "Belém", en: "Belém", titulo: /\bbelem\b/ },
  { pais: "cz", ciudad: "praga", slug: "castillo-de-praga", es: "Castillo de Praga", en: "Prague Castle", titulo: /(castillo de praga|prague castle)/ },
  { pais: "gr", ciudad: "atenas", slug: "acropolis", es: "Acrópolis de Atenas", en: "Acropolis of Athens", titulo: /acropolis/ },
  { pais: "eg", ciudad: "el-cairo", cerca: ["giza"], slug: "piramides-de-giza", es: "Pirámides de Giza", en: "Pyramids of Giza", titulo: /(piramides|pyramids)/ },
  { pais: "in", ciudad: "agra", cerca: ["nueva-delhi"], slug: "taj-mahal", es: "Taj Mahal", en: "Taj Mahal", titulo: /taj mahal/ },
  { pais: "cn", ciudad: "pekin", slug: "gran-muralla-china", es: "Gran Muralla China", en: "Great Wall of China", titulo: /(muralla china|gran muralla|great wall)/ },
  { pais: "cn", ciudad: "pekin", slug: "ciudad-prohibida", es: "Ciudad Prohibida", en: "Forbidden City", titulo: /(ciudad prohibida|forbidden city)/ },
  { pais: "cn", ciudad: "xian", slug: "guerreros-de-terracota", es: "Guerreros de Terracota", en: "Terracotta Warriors", titulo: /terracot?ta/ },
];

export interface AtraccionPagina { atraccion: Atraccion; country: CountryNode; city: CityNode; href: string; tours: TourCardModel[]; indexed: boolean }

const plano = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const costo = (t: TourCardModel) => ({ providerId: t.providerId, kind: t.kind, price: t.price, free: t.isFreeTour });

function armar(tree: CountryNode[], a: Atraccion): AtraccionPagina | null {
  const country = tree.find((c) => c.slug === a.pais);
  const city = country?.cities.find((c) => c.slug === a.ciudad);
  if (!country || !city) return null;
  const href = `${city.href}/${a.slug}`;
  if (allTours(city).some((t) => t.href === href)) return null; // la ficha de un tour con ese slug gana
  const vistos = new Set<string>();
  const tours = [city, ...country.cities.filter((c) => a.cerca?.includes(c.slug))]
    .flatMap((c) => [...c.freeTours, ...c.paidTours, ...c.ownTrips])
    .filter((t) => a.titulo.test(plano(`${t.title} · ${t.titleEn ?? ""}`)) && !vistos.has(t.id) && !!vistos.add(t.id));
  if (tours.length < ATRACCION_MIN_TOURS) return null;
  // Mismo criterio que la ciudad: se indexa con 3 o más tours de proveedores con permiso (REQ-830) y si su ciudad se indexa.
  const conPermiso = tours.filter((t) => t.kind === "own" || indexableProvider(t.providerId ?? "freetour")).length;
  return { atraccion: a, country, city, href, tours: conCostoPrimero(tours, costo), indexed: city.indexed && country.indexable && conPermiso >= ATRACCION_MIN_TOURS };
}

// REQ-11579: `tree` siempre en español (los títulos se comparan ahí); null = la página no existe.
export function atraccionEn(tree: CountryNode[], pais: string, ciudad: string, slug: string): AtraccionPagina | null {
  const a = ATRACCIONES.find((x) => x.pais === pais && x.ciudad === ciudad && x.slug === slug);
  return a ? armar(tree, a) : null;
}

// REQ-11579: las que existen hoy (sitemap); con `ciudad`, solo las de esa ciudad (enlaces).
export function atracciones(tree: CountryNode[], en?: { pais: string; ciudad: string }): AtraccionPagina[] {
  return ATRACCIONES.filter((a) => !en || (a.pais === en.pais && a.ciudad === en.ciudad)).map((a) => armar(tree, a)).filter((x): x is AtraccionPagina => x !== null);
}

export const atraccionNombre = (a: Atraccion, lang: string) => (lang === "es" ? a.es : a.en);

// REQ-11579: español siempre; inglés solo si la ciudad se indexa en inglés y 3 o más tours tienen título en inglés.
export function atraccionLangs(p: AtraccionPagina): SupportedLanguage[] {
  if (!p.indexed) return [];
  const conIngles = p.tours.filter((t) => t.titleEn?.trim()).length >= ATRACCION_MIN_TOURS;
  return conIngles && cityLangs(p.city, p.country).includes("en") ? ["es", "en"] : ["es"];
}

type Copy = { seccion: string; h1: string; titulo: string; intro: string };
const COPY: Record<SupportedLanguage, Copy> = {
  es: { seccion: "Atracciones", h1: "{n}: tours y excursiones", titulo: "{n}: tours en {c}", intro: "{n}: compara {t} experiencias en {c} o con salida desde ahí. Un asesor te ayuda en español por WhatsApp." },
  en: { seccion: "Attractions", h1: "{n}: tours and day trips", titulo: "{n}: tours in {c}", intro: "{n}: compare {t} experiences in or from {c}. An advisor helps you on WhatsApp." },
  pt: { seccion: "Atrações", h1: "{n}: passeios e excursões", titulo: "{n}: passeios em {c}", intro: "{n}: compare {t} experiências em {c} ou com saída de lá. Um assessor ajuda você pelo WhatsApp." },
  fr: { seccion: "Attractions", h1: "{n} : visites et excursions", titulo: "{n} : visites à {c}", intro: "{n} : comparez {t} expériences à {c} ou au départ de la ville. Un conseiller vous aide sur WhatsApp." },
  de: { seccion: "Sehenswürdigkeiten", h1: "{n}: Touren und Ausflüge", titulo: "{n}: Touren in {c}", intro: "{n}: {t} Erlebnisse in oder ab {c} im Vergleich. Beratung über WhatsApp." },
  it: { seccion: "Attrazioni", h1: "{n}: tour ed escursioni", titulo: "{n}: tour a {c}", intro: "{n}: confronta {t} esperienze a {c} o in partenza da lì. Un consulente ti aiuta su WhatsApp." },
};
// REQ-11579: textos con datos reales (conteo y ciudad), sin afirmar nada de la atracción.
export function atraccionCopy(p: AtraccionPagina, lang: SupportedLanguage, ciudad: string): Copy {
  const nombre = atraccionNombre(p.atraccion, lang);
  const pon = (s: string) => s.replace("{n}", nombre).replace("{c}", ciudad).replace("{t}", String(p.tours.length));
  const c = COPY[lang] ?? COPY.en;
  const titulo = `${pon(c.titulo)} | Travel Puzzle`;
  return { seccion: c.seccion, h1: pon(c.h1), titulo: titulo.length <= 60 ? titulo : `${nombre}: tours | Travel Puzzle`, intro: pon(c.intro) };
}

/** REQ-11579: la URL es de una atracción de la lista (con o sin prefijo de idioma), no la ficha de un tour. La usa el humo. */
export const esAtraccionPath = (path: string) => {
  const limpio = path.replace(/[?#].*$/, "").replace(/^\/[a-z]{2}(?=\/destinos\/)/, "");
  return ATRACCIONES.some((a) => limpio === `/destinos/${a.pais}/${a.ciudad}/${a.slug}`);
};
