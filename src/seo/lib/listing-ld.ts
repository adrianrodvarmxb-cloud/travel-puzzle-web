/**
 * REQ-582: ItemList de /tours y de los carruseles del inicio, con las mismas URLs y títulos que pintan sus tarjetas
 * (card-sources.ts), resueltas a la URL canónica final. Puro.
 */
import type { HomeDayTrip, HomeTour } from "@/home/load";
import type { TripCard } from "@/trips/public-load";
import { itemListJsonLd } from "./itemlist";
import { breadcrumbJsonLd, organizationJsonLd } from "./jsonld";
import { ORG_ID, organizationWithContactJsonLd, type ContactInput } from "./pages-jsonld";
import { localizedUrl } from "@/i18n/lib/alternates";
import type { SupportedLanguage } from "@/types";

const NAMES = { es: { featured: "Los más elegidos", dayTrips: "Excursiones de un día" }, en: { featured: "Travelers' top picks", dayTrips: "Day trips" } };
const titleIn = (t: HomeTour, lang: string) => t.titles[lang] ?? t.titles.es ?? t.titles.en ?? "";

// REQ-582
export function homeItemLists({ siteUrl, lang, featured, dayTrips, resolve }: { siteUrl: string; lang: string; featured: HomeTour[]; dayTrips: HomeDayTrip[]; resolve?: Map<string, string> }) {
  const n = lang === "es" ? NAMES.es : NAMES.en;
  const feat = itemListJsonLd({ siteUrl, name: n.featured, resolve, items: featured.map((t) => ({ name: titleIn(t, lang), href: `/tours/${t.id}` })) });
  const day = itemListJsonLd({ siteUrl, name: n.dayTrips, resolve, items: dayTrips.map((d) => (d.type === "tour" ? { name: titleIn(d.tour, lang), href: `/tours/${d.tour.id}` } : { name: d.trip.title, href: d.trip.path })) });
  return [feat, day].filter((x): x is NonNullable<typeof x> => x !== null);
}

// REQ-582
export function toursItemList({ siteUrl, name, tours, trips, resolve }: { siteUrl: string; name: string; tours: { id: string; title: string }[]; trips: Pick<TripCard, "title" | "path">[]; resolve?: Map<string, string> }) {
  return itemListJsonLd({ siteUrl, name, resolve, items: [...tours.map((t) => ({ name: t.title, href: `/tours/${t.id}` })), ...trips.map((t) => ({ name: t.title, href: t.path }))] });
}

// REQ-11031: migas de un catálogo (/tours) para que Google muestre la ruta y no la URL.
export function catalogBreadcrumb(siteUrl: string, home: string, name: string, path: string) {
  return crumbsBreadcrumb(siteUrl, catalogCrumbs(home, name, path)); // REQ-11274: mismas migas que se pintan
}

export type PageCrumb = { name: string; href: string };

// REQ-11274: migas de un hub de un nivel («Inicio › Experiencias»); las pinta <Breadcrumbs> y alimentan el BreadcrumbList.
export function catalogCrumbs(home: string, name: string, path: string): PageCrumb[] {
  return [{ name: home, href: "/" }, { name, href: path }];
}

// REQ-11274: BreadcrumbList del MISMO arreglo que se pinta. Con `lang` (idioma en la URL), las URL llevan su prefijo,
// como los enlaces visibles (LocalizedLink); sin él, la URL de siempre.
export function crumbsBreadcrumb(siteUrl: string, crumbs: PageCrumb[], lang?: SupportedLanguage) {
  const site = siteUrl.replace(/\/+$/, "");
  return breadcrumbJsonLd(crumbs.map((c) => ({ name: c.name, url: lang ? localizedUrl(site, c.href, lang) : `${site}${c.href}` })));
}

// REQ-11031: /guias listaba ciudades sin ningún JSON-LD.
export function guidesItemList(siteUrl: string, name: string, index: { cities: { nombre: string; href: string }[] }[]) {
  return itemListJsonLd({ siteUrl, name, items: index.flatMap((c) => c.cities.map((ci) => ({ name: ci.nombre, href: ci.href }))) });
}

// REQ-11031: Organization con el mismo @id que el inicio, /nosotros y /contacto (REQ-245), en todo el sitio.
// REQ-11270: con `contact`, la misma Organization lleva el contactPoint que antes repetían /nosotros y /contacto.
export function siteOrganizationLd(siteUrl: string, socials: { name: string; url: string }[], contact?: ContactInput) {
  if (contact) return organizationWithContactJsonLd(siteUrl, socials.map((s) => s.url), contact);
  return { ...organizationJsonLd(siteUrl, socials.map((s) => s.url)), "@id": ORG_ID(siteUrl) };
}
