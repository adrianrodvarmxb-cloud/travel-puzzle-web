/** REQ-11820: guías y artículos publicados, por idioma. El contenido va en el código: se arma una vez por instancia. */
import { GUIAS_PILAR } from "@/blog/content/pilares";
import { blogState } from "@/blog/server";
import { pillarIn, postsIn } from "@/blog/lib/i18n";
import { pillarPath, pillarsWithPosts, postPath } from "@/blog/lib/registry";
import { guidesIndexFor } from "@/destinations/guias";
import type { GuiaSugerida } from "./lib/guias";

/** «visa china» encuentra la guía que contesta esa pregunta (solo en español y ya aprobada). */
const preguntas = (slug: string, lang: string) => { const g = lang === "es" ? GUIAS_PILAR[slug] : undefined; return g?.aprobado ? g.sections.map((s) => s.h2).join(" ") : ""; };

const memoria = new Map<string, GuiaSugerida[]>();

// REQ-11820
export function guiasDe(lang: string): GuiaSugerida[] {
  const previas = memoria.get(lang);
  if (previas) return previas;
  const { visible, flags } = blogState();
  const posts = postsIn(visible, lang);
  const lista: GuiaSugerida[] = [
    ...pillarsWithPosts(posts, lang).map((p) => { const t = pillarIn(p, lang); return { label: t.h1, href: pillarPath(p.slug), terminos: `${t.name} ${preguntas(p.slug, lang)}` }; }),
    ...(flags.primeraPieza ? guidesIndexFor(lang).flatMap((c) => c.cities.map((ci) => ({ label: ci.titulo, href: ci.href, terminos: ci.nombre }))) : []),
    ...[...posts].sort((a, b) => (a.publishedAt < b.publishedAt ? 1 : -1)).map((p) => ({ label: p.title, href: postPath(p), terminos: p.targetTerm })),
  ];
  memoria.set(lang, lista);
  return lista;
}
