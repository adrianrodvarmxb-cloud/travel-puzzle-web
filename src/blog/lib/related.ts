/**
 * REQ-11268: artículos del blog que se enlazan desde las páginas del sitio (inicio, país y ciudad), para que Google vea
 * la relación entre la página que vende y la guía que explica (estrategia-topic-cluster §3 y §5). Puro.
 * Solo publicados. Sin artículos, la página no pinta el bloque.
 */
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
