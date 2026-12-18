/** REQ-11268: I/O del bloque «Del blog» de las páginas del sitio. Si algo falla, sin bloque (nunca tumba la página). */
import { blogState } from "./server";
import { CALENDARIO } from "./content/calendario";
import { relatedPosts, pillarForPath, type Destino } from "./lib/related";
import { postsIn, pillarIn } from "./lib/i18n";
import { cardModel } from "./lib/view";
import { pillarPath } from "./lib/registry";
import type { PostCardModel } from "@/components/blog/PostCard";

export interface FromBlogModel { cards: PostCardModel[]; guide: { href: string; label: string } | null }
const EMPTY: FromBlogModel = { cards: [], guide: null };

// REQ-11268
export function fromBlog(destino: Destino | null, lang: string, limit = 3): FromBlogModel {
  try {
    const s = blogState();
    if (!s.flags.enabled) return EMPTY;
    const posts = postsIn(s.visible.filter((p) => !p.draft), lang);
    const cards = relatedPosts(posts, CALENDARIO, destino, limit).map((p) => cardModel(p, lang));
    const path = destino ? `/destinos/${destino.pais}${destino.ciudad ? `/${destino.ciudad}` : ""}` : null;
    const pl = path ? pillarForPath(path) : null;
    const guide = pl && posts.some((p) => p.pillar === pl.slug) ? { href: pillarPath(pl.slug), label: pillarIn(pl, lang).h1 } : null;
    return { cards, guide };
  } catch (e) {
    console.error("fromBlog", e);
    return EMPTY;
  }
}

// REQ-11609: «Del blog» de una región: lo más reciente de sus pilares (con imagen, como el resto de las tarjetas).
export function fromBlogPilares(pilares: readonly string[], lang: string, limit = 3): FromBlogModel {
  try {
    const s = blogState();
    if (!s.flags.enabled) return EMPTY;
    const posts = postsIn(s.visible.filter((p) => !p.draft && pilares.includes(p.pillar)), lang);
    const cards = relatedPosts(posts, CALENDARIO, null, limit).map((p) => cardModel(p, lang));
    return { cards, guide: null };
  } catch (e) {
    console.error("fromBlogPilares", e);
    return EMPTY;
  }
}
