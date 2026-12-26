/**
 * REQ-11268: artículos del blog que se enlazan desde las páginas del sitio (inicio, país y ciudad), para que Google vea
 * la relación entre la página que vende y la guía que explica (estrategia-topic-cluster §3 y §5). Puro.
 * Solo publicados. Sin artículos, la página no pinta el bloque.
 */
import { continentOf } from "@/home/lib/continents";
import type { Post } from "./schema";
import type { CalendarItem } from "../content/calendario";
import { PILLARS, type Pillar } from "./pillars";

export interface Destino { pais: string; ciudad?: string }

const catalogOf = (p: Post, cal: CalendarItem[]): string | null => {
  const id = (p as { tema?: { clusterId?: string } }).tema?.clusterId;
  return (id && cal.find((c) => c.id === id)?.catalog) || null;
};

// REQ-11731: la ciudad de la que habla el artículo, según el calendario; null si es de un país o de una región.
export function ciudadDe(p: Post, cal: CalendarItem[]): Required<Destino> | null {
  const m = catalogOf(p, cal)?.match(/^\/destinos\/([a-z]{2})\/([a-z0-9-]+)$/);
  return m ? { pais: m[1], ciudad: m[2] } : null;
}

// REQ-11268
export function pillarForPath(path: string): Pillar | null {
  return PILLARS.find((p) => p.status === "activo" && p.commercial.destinos === path) ?? null;
}

/** Ciudades del pilar «Caribe mexicano»: su página comercial es Cancún, pero la guía cubre toda la costa. */
export const CARIBE = new Set(["cancun", "tulum", "playa-del-carmen", "cozumel", "isla-mujeres", "bacalar"]);

// REQ-11954: la guía pilar que cubre una ciudad o un país, tenga o no artículos propios; null si ninguna lo cubre.
export function pilarDelDestino(d: Destino): Pillar | null {
  const pais = `/destinos/${d.pais}`;
  if (d.ciudad && d.pais === "mx" && CARIBE.has(d.ciudad)) return pillarForPath(`${pais}/cancun`);
  return (d.ciudad ? pillarForPath(`${pais}/${d.ciudad}`) : null) ?? pillarForPath(pais)
    ?? (d.ciudad ? null : PILLARS.find((p) => p.status === "activo" && p.commercial.destinos?.startsWith(`${pais}/`)) ?? null)
    ?? (continentOf(d.pais) === "europa" ? PILLARS.find((p) => p.slug === "europa") ?? null : null);
}

// REQ-11954: los artículos de la ciudad; si no hay, los del país; si no hay, los de su guía pilar que no son de otro lugar.
export function postsDelDestino(posts: Post[], cal: CalendarItem[], d: Destino, limit = 3): Post[] {
  const propios = relatedPosts(posts, cal, d, limit);
  if (propios.length) return propios;
  if (d.ciudad) return postsDelDestino(posts, cal, { pais: d.pais }, limit);
  const pilar = pilarDelDestino(d);
  return pilar ? relatedPosts(posts.filter((p) => p.pillar === pilar.slug && !catalogOf(p, cal)?.startsWith("/destinos/")), cal, null, limit) : [];
}

function matches(p: Post, cal: CalendarItem[], d: Destino): boolean {
  const catalog = catalogOf(p, cal);
  const country = `/destinos/${d.pais}`;
  if (d.ciudad) return catalog === `${country}/${d.ciudad}`;
  if (catalog === country || catalog?.startsWith(`${country}/`)) return true;
  return pillarForPath(country)?.slug === p.pillar;
}

// REQ-11268: destino null = inicio (los más recientes).
export function relatedPosts(posts: Post[], cal: CalendarItem[], destino: Destino | null, limit = 3): Post[] {
  return posts
    .filter((p) => !p.draft && (!destino || matches(p, cal, destino)))
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
    .slice(0, limit);
}
