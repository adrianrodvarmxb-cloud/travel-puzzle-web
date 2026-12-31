/** Titles por tipo de página (skill sitelinks-google): la sección primero, la marca al final. Puro. */
import { clip, SITE_META } from "./meta";

const BRAND = SITE_META.name;

// REQ-099
// REQ-173: «experiencias» en lugar de «tours» (PO, 6 nov 2026).
// REQ-12200: con costo primero; reemplaza el orden del 6-11-2026 (REQ-173).
export const HOME_TITLE = `${BRAND} – Experiencias, traslados y free tours en todo el mundo`;

const list = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} y ${xs[xs.length - 1]}`);

// REQ-099: description de la home con los destinos principales.
export function homeDescription(destinations: string[]): string {
  const where = destinations.length ? ` en ${list(destinations)}` : " en todo el mundo";
  return clip(`Experiencias, traslados y free tours${where}, con guías locales y Mila, asistente con IA, por WhatsApp.`);
}

// REQ-11273 (sitelinks, como en Valor Proyectos): toda página indexable lleva «Sección | Travel Puzzle». El separador
// viejo del template del layout («Sección · Travel Puzzle») queda como LEGACY, reversible.
export const TITLE_SEPARATOR = " | ";
export const LEGACY_TITLE_SEPARATOR = " · ";
// REQ-11273: template de Next (layout raíz); `%s` es la sección.
export const TITLE_TEMPLATE = `%s${TITLE_SEPARATOR}${BRAND}`;
export const LEGACY_TITLE_TEMPLATE = `%s${LEGACY_TITLE_SEPARATOR}${BRAND}`;

// REQ-11273: lo que Next arma con el template para un title de sección (sin `absolute`).
export const applyTitleTemplate = (section: string) => TITLE_TEMPLATE.replace("%s", section);

// REQ-11273: «Sección | Travel Puzzle»: marca una sola vez y al final, separador «|».
export function isSectionBrandTitle(title: string): boolean {
  const suffix = `${TITLE_SEPARATOR}${BRAND}`;
  if (!title.endsWith(suffix)) return false;
  const section = title.slice(0, -suffix.length);
  return section.trim().length > 0 && section === section.trim() && !section.includes(BRAND);
}

// REQ-099 REQ-11273
export const hubTitle = (section: string) => `${section.trim()}${TITLE_SEPARATOR}${BRAND}`;
// REQ-099
export const freeToursCityTitle = (city: string) => `Free tours en ${city.trim()}: tú decides cuánto vale | ${BRAND}`;
// REQ-099
export function tourTitle({ title, city, isFreeTour }: { title: string; city: string; isFreeTour: boolean }): string {
  return `${title.trim()} – ${isFreeTour ? "Free tour" : "Tour"} en ${city.trim()} | ${BRAND}`;
}

// REQ-099: titles repetidos entre URLs distintas (sin distinguir mayúsculas ni espacios).
export function findDuplicateTitles(pages: { url: string; title: string }[]): { title: string; urls: string[] }[] {
  const by = new Map<string, string[]>();
  for (const p of pages) {
    const k = p.title.replace(/\s+/g, " ").trim().toLowerCase();
    by.set(k, [...(by.get(k) ?? []), p.url]);
  }
  return [...by].filter(([, urls]) => urls.length > 1).map(([title, urls]) => ({ title, urls }));
}

// REQ-11032: la description genérica («Tour en X con un guía local.») suma duración y precio, para todo proveedor.
// REQ-11032: tope del criterio («≤ 155»).
export const FICHA_DESCRIPTION_MAX = 155;

// REQ-11032 (hallazgo SEO 17-12-2026): «un punto destacado» propio del producto va primero, para que la description no
// sea la misma en miles de fichas.
export function fichaDescription(base: string, f: { duration: string | null; price: string | null; highlight?: string | null }, lang: string): string {
  const es = lang === "es";
  // REQ-11032: duración y precio nunca se recortan; el recorte cae en el destacado y la frase base (≤ 155 con el «…»).
  const tail = [f.duration ? `${es ? "Duración" : "Duration"}: ${f.duration}.` : "", f.price ? `${f.price}.` : ""].filter(Boolean).join(" ");
  const hl = f.highlight?.trim() ?? "";
  const room = FICHA_DESCRIPTION_MAX - (tail ? tail.length + 1 : 0);
  // Con destacado, la frase base solo entra si cabe completa (nunca «con un…»).
  const full = [hl, base.trim()].filter(Boolean).join(" ");
  const head = !hl || full.length <= room ? full : hl;
  if (!tail) return clip(head, FICHA_DESCRIPTION_MAX - 1);
  if (room < 20) return clip(`${head} ${tail}`, FICHA_DESCRIPTION_MAX - 1);
  const h = head.length <= room ? head : clip(head, room - 1);
  return `${h} ${tail}`;
}

// REQ-11032: primera oración de un resumen ya permitido (briefText), en ≤ 100 caracteres y sin cortar palabras. Puro.
export function fichaHighlight(text: string | null | undefined, max = 100): string | null {
  // Los resúmenes de algunos proveedores llegan con HTML, a veces escapado: se decodifica y se quitan las etiquetas.
  const decoded = (text ?? "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, " ");
  const t = decoded.replace(/<\/(p|div|li|h\d)>/gi, ". ").replace(/<br\s*\/?>/gi, ". ").replace(/<[^>]*>/g, "").replace(/&amp;/g, "&").replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, "").replace(/\s+/g, " ").replace(/\.\s*\./g, ".").trim();
  if (!t) return null;
  const end = t.search(/[.!?](\s|$)/);
  const first = end >= 0 ? t.slice(0, end + 1) : t;
  return first.length <= max ? first : clip(first, max - 1);
}

// REQ-11141: el title de ficha no pasa de 60; se pierde primero la marca y luego se recorta en palabra completa
// (reemplaza REQ-099/415 solo para fichas, PO 6-12-2026).
export function capFichaTitle(title: string, max = 60): string {
  if (title.length <= max) return title;
  const sinMarca = title.endsWith(` | ${BRAND}`) ? title.slice(0, -` | ${BRAND}`.length) : title;
  return sinMarca.length <= max ? sinMarca : clip(sinMarca, max - 1);
}
