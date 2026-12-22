/** REQ-11761: página pilar como guía propia: texto aprobado, «En esta página» y guías de ciudad del destino. Puro. */
import { continentOf } from "@/home/lib/continents";
import type { GuideCityLink, GuideCountry } from "@/destinations/lib/guias-index";
import { GUIAS_PILAR, type GuiaPilar } from "../content/pilares";
import type { Pillar } from "./pillars";
import type { BlogImage, Post } from "./schema";

/** El texto solo existe en español; sin aprobar, solo se ve en el preview con borradores. */
export function guiaDelPilar(slug: string, lang: string, borradores: boolean): GuiaPilar | null {
  const g = lang === "es" ? GUIAS_PILAR[slug] : undefined;
  return g && (g.aprobado || borradores) ? g : null;
}

/** La foto con su texto alternativo, crédito y licencia, tal como la registró su artículo. */
export function fotoDelBlog(ref: string, posts: Post[]): BlogImage | null {
  const src = `/blog/img/${ref}`;
  return posts.flatMap((p) => [...(p.cover ? [p.cover] : []), ...(p.imagenes ?? []).flatMap((b) => b.fotos)]).find((f) => f.src === src) ?? null;
}

const CARIBE = new Set(["cancun", "tulum", "playa-del-carmen", "cozumel", "isla-mujeres", "bacalar"]);

export function guiasDelPilar(p: Pillar, index: GuideCountry[]): GuideCityLink[] {
  if (p.slug === "europa") return index.filter((c) => continentOf(c.pais) === "europa").flatMap((c) => c.cities);
  const m = p.commercial.destinos?.match(/^\/destinos\/([a-z]{2})(?:\/([a-z0-9-]+))?$/);
  if (!m) return [];
  const cities = index.find((c) => c.pais === m[1])?.cities ?? [];
  if (!m[2]) return cities;
  return cities.filter((c) => (p.slug === "caribe-mexicano" ? CARIBE.has(c.ciudad) : c.ciudad === m[2]));
}
