/** Título, descripción e imagen para la vista previa al compartir (WhatsApp, Facebook, etc.). */
import { formatRating } from "@/home/lib/format";
import { ogLocale } from "@/i18n/lib/locales";
import type { SupportedLanguage } from "@/types";

export const SITE_META = {
  name: "Travel Puzzle",
  title: "Travel Puzzle · Te armamos tu viaje",
  // REQ-11581 (Adri, tarjeta 18-12-2026 16:31 UTC; reemplaza a REQ-11547 en español): <title> y descripción del inicio en Google; `title` y `description` quedan para compartir.
  searchTitle: "Travel Puzzle: viajes, circuitos y tours desde México",
  searchDescription: "Agencia de viajes desde México: circuitos, tours, free tours y traslados en todo el mundo, con precio final en pesos y Mila, asistente con IA, por WhatsApp.",
  description: "Tours con guías locales en todo el mundo y Mila, asistente con IA, que te acompaña por WhatsApp.",
  // Nombre nuevo para que WhatsApp y Facebook no muestren la imagen anterior en caché.
  image: "/og-2.jpg",
};

/** REQ-11014: el `openGraph` de una página reemplaza entero al del layout; cada página lo repite. */
export const OG_IMAGES = [{ url: SITE_META.image, width: 1200, height: 630, alt: "Travel Puzzle · Tu próximo viaje, pieza por pieza." }];

/**
 * REQ-11280: Open Graph propio de una página (como Valor Proyectos REQ-100): og:url = su canonical, su título y su
 * descripción y og:locale de su idioma. Sin esto la página heredaba el del layout y al compartirla salía el inicio.
 */
// REQ-11280
export function pageOpenGraph({ title, description, url, lang = "es" }: { title: string; description: string; url: string; lang?: SupportedLanguage }) {
  return {
    type: "website" as const,
    siteName: SITE_META.name,
    title: title.includes(SITE_META.name) ? title : `${title} · ${SITE_META.name}`,
    description,
    url,
    locale: ogLocale(lang),
    images: OG_IMAGES,
  };
}

/** Corta el texto en un límite sin romper palabras. */
export function clip(text: string, max = 160): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  const sp = cut.lastIndexOf(" ");
  return `${(sp > max * 0.5 ? cut.slice(0, sp) : cut).replace(/[\s,;:.\-–]+$/, "")}…`;
}

const REVIEWS: Record<string, string> = { es: "reseñas", en: "reviews", pt: "avaliações", de: "Bewertungen", fr: "avis", it: "recensioni" };

export function tourMeta(
  t: { title: string; brief: string | null; rating: number | string | null; reviews: number; image: string | null },
  lang: string
) {
  const rating = formatRating(t.rating);
  const title = rating && t.reviews > 0 ? `${t.title} · ★ ${rating} (${t.reviews.toLocaleString("en-US")} ${REVIEWS[lang] ?? REVIEWS.en})` : t.title;
  return {
    title,
    description: t.brief?.trim() ? clip(t.brief) : SITE_META.description,
    image: t.image?.startsWith("https://") ? t.image : SITE_META.image,
  };
}
