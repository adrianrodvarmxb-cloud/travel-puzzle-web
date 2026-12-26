/** REQ-11268: I/O del bloque «Del blog» de las páginas del sitio. Si algo falla, sin bloque (nunca tumba la página). */
import { blogState } from "./server";
import { CALENDARIO } from "./content/calendario";
import { ciudadDe, pilarDelDestino, postsDelDestino, relatedPosts, type Destino } from "./lib/related";
import { PILLARS, type Pillar } from "./lib/pillars";
import type { Post } from "./lib/schema";
import { postsIn, pillarIn } from "./lib/i18n";
import { cardModel } from "./lib/view";
import { pillarPath, pillarsWithPosts, postsDelPilar } from "./lib/registry";
import type { PostCardModel } from "@/components/blog/PostCard";

export interface Enlace { href: string; label: string }
/** `guides`: las guías pilar que cubren la página (REQ-11954). `propio`: el artículo de esa misma ciudad, si lo hay. */
export interface FromBlogModel { cards: PostCardModel[]; guides: Enlace[]; propio: Enlace | null }
const EMPTY: FromBlogModel = { cards: [], guides: [], propio: null };

const GUIA: Record<string, string> = { es: "Guía", en: "Guide", pt: "Guia", fr: "Guide", de: "Ratgeber", it: "Guida" };
const conArticulos = (pilares: (Pillar | null)[], posts: Post[], lang: string): Enlace[] =>
  pilares.flatMap((p) => (p && pillarsWithPosts(posts, lang).includes(p) ? [{ href: pillarPath(p.slug), label: `${GUIA[lang] ?? GUIA.es}: ${pillarIn(p, lang).h1}` }] : []));

// REQ-11268
export function fromBlog(destino: Destino | null, lang: string, limit = 3): FromBlogModel {
  try {
    const s = blogState();
    if (!s.flags.enabled) return EMPTY;
    const posts = postsIn(s.visible.filter((p) => !p.draft), lang);
    if (!destino) return { ...EMPTY, cards: relatedPosts(posts, CALENDARIO, null, limit).map((p) => cardModel(p, lang)) };
    const elegidos = postsDelDestino(posts, CALENDARIO, destino, limit); // REQ-11954
    const cards = elegidos.map((p) => cardModel(p, lang));
    const suyo = elegidos.findIndex((p) => { const c = ciudadDe(p, CALENDARIO); return c?.pais === destino.pais && c.ciudad === destino.ciudad; });
    return { cards, guides: conArticulos([pilarDelDestino(destino)], posts, lang), propio: suyo < 0 ? null : { href: cards[suyo].href, label: cards[suyo].title } };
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
    const posts = postsIn(pilares.flatMap((x) => postsDelPilar(x, s.visible)).filter((p) => !p.draft), lang);
    const cards = relatedPosts(posts, CALENDARIO, null, limit).map((p) => cardModel(p, lang));
    return { ...EMPTY, cards, guides: conArticulos(PILLARS.filter((p) => pilares.includes(p.slug)), posts, lang) }; // REQ-11954
  } catch (e) {
    console.error("fromBlogPilares", e);
    return EMPTY;
  }
}
