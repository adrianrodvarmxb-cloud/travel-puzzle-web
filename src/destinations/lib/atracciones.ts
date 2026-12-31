/**
 * REQ-11579 (G-MX3, PO 18-12-2026: «Sí, solo con 3 o más tours»): página por atracción que junta sus tours, como
 * Civitatis. Lista curada; un tour entra si su título en español o inglés nombra la atracción, de cualquier proveedor.
 * Puro: sale del árbol de destinos en español, sin consultas nuevas.
 */
import type { SupportedLanguage } from "@/types";
import { conCostoPrimero } from "@/tours/lib/orden-origen";
import { indexableProvider } from "@/seo/lib/enrichment";
import { ACTIVIDADES } from "./actividades-lista";
import { ATRACCIONES, type Atraccion } from "./atracciones-lista";
import { NOMBRES_ATRACCION } from "./atracciones-nombres";
import { allTours, type CityNode, type CountryNode, type TourCardModel } from "./catalog";
import { cityLangs } from "./locale";

export const ATRACCION_MIN_TOURS = 3;

const PAGINAS: readonly Atraccion[] = [...ATRACCIONES, ...ACTIVIDADES]; // REQ-11799

export interface AtraccionPagina { atraccion: Atraccion; country: CountryNode; city: CityNode; href: string; tours: TourCardModel[]; indexed: boolean }

const TRASLADO = /^(traslado|transfer|transporte)/; // REQ-11730: un traslado no es una visita a la atracción
const plano = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
export const costoDeTarjeta = (t: TourCardModel) => ({ providerId: t.providerId, kind: t.kind, price: t.price, free: t.isFreeTour });

// REQ-12200: primero la página con más tours con costo; a igualdad, la de más tours.
const conCosto = (p: AtraccionPagina) => p.tours.filter((t) => !t.isFreeTour).length;
const masConCosto = (a: AtraccionPagina, b: AtraccionPagina) => conCosto(b) - conCosto(a) || b.tours.length - a.tours.length;

function armar(tree: CountryNode[], a: Atraccion): AtraccionPagina | null {
  const country = tree.find((c) => c.slug === a.pais);
  const city = country?.cities.find((c) => c.slug === a.ciudad);
  if (!country || !city) return null;
  const href = `${city.href}/${a.slug}`;
  if (allTours(city).some((t) => t.href === href)) return null; // la ficha de un tour con ese slug gana
  const vistos = new Set<string>();
  const tours = [city, ...country.cities.filter((c) => a.cerca?.includes(c.slug))]
    .flatMap((c) => [...c.freeTours, ...c.paidTours, ...c.ownTrips])
    .filter((t) => !TRASLADO.test(plano(t.title)) && !a.sin?.test(plano(t.title)) && a.titulo.test(plano(`${t.title} · ${t.titleEn ?? ""}`)) && !vistos.has(t.id) && !!vistos.add(t.id));
  if (tours.length < ATRACCION_MIN_TOURS) return null;
  // Mismo criterio que la ciudad: se indexa con 3 o más tours de proveedores con permiso (REQ-830) y si su ciudad se indexa.
  const conPermiso = tours.filter((t) => t.kind === "own" || indexableProvider(t.providerId ?? "freetour")).length;
  return { atraccion: a, country, city, href, tours: conCostoPrimero(tours, costoDeTarjeta), indexed: city.indexed && country.indexable && conPermiso >= ATRACCION_MIN_TOURS };
}

// REQ-11579: `tree` siempre en español (los títulos se comparan ahí); null = la página no existe.
export function atraccionEn(tree: CountryNode[], pais: string, ciudad: string, slug: string): AtraccionPagina | null {
  const a = PAGINAS.find((x) => x.pais === pais && x.ciudad === ciudad && x.slug === slug);
  return a ? armar(tree, a) : null;
}

// REQ-11579: las que existen hoy, primero la de más tours con costo (REQ-12200; sitemap); con `ciudad`, las de esa ciudad y las que se visitan desde ella (enlaces).
export function atracciones(tree: CountryNode[], en?: { pais: string; ciudad: string }): AtraccionPagina[] {
  return PAGINAS.filter((a) => !en || (a.pais === en.pais && (a.ciudad === en.ciudad || a.cerca?.includes(en.ciudad)))).map((a) => armar(tree, a)).filter((x): x is AtraccionPagina => x !== null).sort(masConCosto);
}

// REQ-11759: solo arma las que pasan por nombre (es, en); el buscador no recorre la lista entera.
export function atraccionesPorNombre(tree: CountryNode[], pasa: (nombres: string[], a: Atraccion) => boolean): AtraccionPagina[] {
  return PAGINAS.filter((a) => pasa([a.es, a.en], a)).map((a) => armar(tree, a)).filter((x): x is AtraccionPagina => x !== null).sort(masConCosto);
}
// REQ-11731: las que visita un tour o viaje. Un viaje y un tour pueden repetir id: se compara también el tipo.
export const atraccionesDelTour = (tree: CountryNode[], en: { pais: string; ciudad: string }, tour: { id: TourCardModel["id"]; kind: TourCardModel["kind"] }): AtraccionPagina[] =>
  atracciones(tree, en).filter((a) => a.tours.some((t) => t.id === tour.id && t.kind === tour.kind));

// REQ-12246: pt, fr, it y de con su nombre; sin él, el nombre propio.
const ORDEN = ["pt", "fr", "it", "de"];
export const atraccionNombre = (a: Atraccion, lang: string) =>
  lang === "es" ? a.es : lang === "en" ? a.en : (NOMBRES_ATRACCION[a.slug]?.[ORDEN.indexOf(lang)] ?? (ORDEN.includes(lang) ? a.es : a.en));

// REQ-11579: español siempre; inglés solo si la ciudad se indexa en inglés y 3 o más tours tienen título en inglés.
export function atraccionLangs(p: AtraccionPagina): SupportedLanguage[] {
  if (!p.indexed) return [];
  const conIngles = p.tours.filter((t) => t.titleEn?.trim()).length >= ATRACCION_MIN_TOURS;
  return conIngles && cityLangs(p.city, p.country).includes("en") ? ["es", "en"] : ["es"];
}

type Copy = { seccion: string; h1: string; titulo: string; intro: string };
const COPY: Record<SupportedLanguage, Copy> = {
  es: { seccion: "Atracciones", h1: "{n}: tours y excursiones", titulo: "{n}: tours en {c}", intro: "{n}: compara {t} tours y excursiones por precio, duración y lo que incluyen, y elige el que va con tu viaje. Si dudas, Mila, nuestra asistente con IA, te ayuda en español por WhatsApp." },
  en: { seccion: "Attractions", h1: "{n}: tours and day trips", titulo: "{n}: tours in {c}", intro: "{n}: compare {t} tours and day trips. Mila, our AI assistant, helps you on WhatsApp." },
  pt: { seccion: "Atrações", h1: "{n}: passeios e excursões", titulo: "{n}: passeios em {c}", intro: "{n}: compare {t} passeios e excursões. A Mila, nossa assistente de IA, ajuda você pelo WhatsApp." },
  fr: { seccion: "Attractions", h1: "{n} : visites et excursions", titulo: "{n} : visites à {c}", intro: "{n} : comparez {t} visites et excursions. Mila, notre assistante IA, vous aide sur WhatsApp." },
  de: { seccion: "Sehenswürdigkeiten", h1: "{n}: Touren und Ausflüge", titulo: "{n}: Touren in {c}", intro: "{n}: {t} Touren und Ausflüge im Vergleich. Mila, unsere KI-Assistentin, hilft Ihnen über WhatsApp." },
  it: { seccion: "Attrazioni", h1: "{n}: tour ed escursioni", titulo: "{n}: tour a {c}", intro: "{n}: confronta {t} tour ed escursioni. Mila, la nostra assistente IA, ti aiuta su WhatsApp." },
};
// REQ-11799: «Safaris en Arusha»; la ciudad va en el nombre porque la actividad sola no es un lugar.
const COPY_ACTIVIDAD: Record<SupportedLanguage, Copy> = {
  es: { seccion: "Actividades", h1: "{n} en {c}", titulo: "{n} en {c}: {t} opciones", intro: "¿Buscas {m} en {c}? Compara {t} tours por precio, duración y lo que incluyen, y elige el que va con tu viaje. Si dudas, Mila, nuestra asistente con IA, te ayuda en español por WhatsApp." },
  en: { seccion: "Activities", h1: "{n} in {c}", titulo: "{n} in {c}: {t} options", intro: "{n} in {c}: compare {t} tours by price, length and what they include. Mila, our AI assistant, helps you on WhatsApp." },
  pt: { seccion: "Atividades", h1: "{n}: {c}", titulo: "{n}: {c}", intro: "{n}, {c}: compare {t} passeios. A Mila, nossa assistente de IA, ajuda você pelo WhatsApp." },
  fr: { seccion: "Activités", h1: "{n} : {c}", titulo: "{n} : {c}", intro: "{n}, {c} : comparez {t} visites. Mila, notre assistante IA, vous aide sur WhatsApp." },
  de: { seccion: "Aktivitäten", h1: "{n}: {c}", titulo: "{n}: {c}", intro: "{n}, {c}: {t} Touren im Vergleich. Mila, unsere KI-Assistentin, hilft Ihnen über WhatsApp." },
  it: { seccion: "Attività", h1: "{n}: {c}", titulo: "{n}: {c}", intro: "{n}, {c}: confronta {t} tour. Mila, la nostra assistente IA, ti aiuta su WhatsApp." },
};
// REQ-11579: textos con datos reales (conteo y ciudad), sin afirmar nada de la atracción.
export function atraccionCopy(p: AtraccionPagina, lang: SupportedLanguage, ciudad: string): Copy {
  const nombre = atraccionNombre(p.atraccion, lang);
  const lugar = (s: string) => (p.atraccion.desde ? s.replace(" en {c}", " desde {c}").replace(" in {c}", " from {c}") : s); // REQ-11900
  const pon = (s: string) => lugar(s).replace("{n}", nombre).replace("{m}", nombre.toLowerCase()).replace("{c}", ciudad).replace("{t}", String(p.tours.length));
  const textos = p.atraccion.actividad ? COPY_ACTIVIDAD : COPY;
  const c = textos[lang] ?? textos.en;
  const titulo = `${pon(c.titulo)} | Travel Puzzle`;
  return { seccion: c.seccion, h1: pon(c.h1), titulo: titulo.length <= 60 ? titulo : p.atraccion.actividad ? pon(c.titulo) : `${nombre}: tours | Travel Puzzle`, intro: pon(c.intro) };
}

/** REQ-11579: la URL es de una atracción de la lista (con o sin prefijo de idioma), no la ficha de un tour. La usa el humo. */
export const esAtraccionPath = (path: string) => {
  const limpio = path.replace(/[?#].*$/, "").replace(/^\/[a-z]{2}(?=\/destinos\/)/, "");
  return PAGINAS.some((a) => limpio === `/destinos/${a.pais}/${a.ciudad}/${a.slug}`);
};

// REQ-11961: en la ficha, primero los lugares que visita y después los demás de su ciudad (como Civitatis y Viator).
export function lugaresDeLaFicha(tree: CountryNode[], donde: { pais: string; ciudad: string }, tour: Parameters<typeof atraccionesDelTour>[2], n = 8): AtraccionPagina[] {
  const suyos = atraccionesDelTour(tree, donde, tour);
  const ya = new Set(suyos.map((a) => a.href));
  return [...suyos, ...atracciones(tree, donde).filter((a) => !ya.has(a.href)).slice(0, Math.max(0, n - suyos.length))];
}
