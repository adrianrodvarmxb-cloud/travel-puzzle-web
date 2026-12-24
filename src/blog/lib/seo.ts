/**
 * REQ-274, REQ-275: metadatos, JSON-LD, compartir y sitemap del blog. Puro.
 * BlogPosting + Person/Organization (REQ-971) + BreadcrumbList, coherentes con el texto visible; sin FAQPage (no da resultado enriquecido).
 * REQ-973, REQ-974, REQ-976: entradas para llms.txt, IndexNow y la prueba de humo.
 */
import type { Post } from "./schema";
import type { Author } from "../content/authors";
import { pillarBySlug } from "./pillars";
import { imageUrl, imageVariants } from "./images";
import { postPath, pillarPath, pillarsWithPosts, postsDelPilar } from "./registry";
import { ORG_ID } from "@/seo/lib/pages-jsonld";
import { personId } from "@/seo/lib/entidad";
import type { UrlEntry } from "@/seo/lib/sitemaps";
import { localizedUrl } from "@/i18n/lib/alternates";
import { blogLabels, blogLangs, pilarLangs, postLangs, type BlogLang } from "./i18n";

const base = (u: string) => u.replace(/\/+$/, "");

export function postMeta(p: Post) {
  return { title: p.seoTitle ?? p.title /* REQ-11608 */, description: p.summary.slice(0, 155), canonical: postPath(p), noindex: p.draft };
}

// REQ-274
export function blogPostingJsonLd(p: Post, author: Author, siteUrl: string, lang: string = "es") {
  const site = base(siteUrl);
  const url = `${site}${postPath(p)}`;
  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: p.title,
    description: p.summary,
    datePublished: p.publishedAt,
    ...(p.updatedAt ? { dateModified: p.updatedAt } : {}),
    inLanguage: blogLabels(lang).inLanguage, // REQ-11520
    articleSection: pillarBySlug(p.pillar)?.name ?? p.pillar,
    mainEntityOfPage: url,
    url,
    // REQ-1058: la portada en JPG de 1600 px (URL absoluta)
    ...(p.cover?.src ? { image: imageVariants(p.cover.src).local ? imageUrl(p.cover.src, site) : p.cover.src.startsWith("/") ? `${site}${p.cover.src}` : p.cover.src } : {}),
    // REQ-971: el equipo editorial es Organization ligada a la organización del sitio; nunca una persona inventada.
    author: author.kind === "Organization"
      ? { "@type": "Organization", name: author.name, url: `${site}/`, parentOrganization: { "@id": ORG_ID(site) } }
      : {
          "@type": "Person",
          "@id": personId(site, author), // REQ-11270: la misma Person del grafo del sitio
          name: author.name,
          ...(author.jobTitle ? { jobTitle: author.jobTitle } : {}),
          ...(author.sameAs.length ? { sameAs: author.sameAs } : {}),
        },
    publisher: { "@id": ORG_ID(site) },
  };
}

// REQ-275
export function shareLinks(url: string, title: string): { name: "WhatsApp" | "Facebook" | "LinkedIn"; href: string }[] {
  const tagged = (src: string) => `${url}${url.includes("?") ? "&" : "?"}utm_source=${src}&utm_medium=social&utm_campaign=blog`;
  return [
    { name: "WhatsApp", href: `https://wa.me/?text=${encodeURIComponent(`${title} ${tagged("whatsapp")}`)}` },
    { name: "Facebook", href: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(tagged("facebook"))}` },
    { name: "LinkedIn", href: `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(tagged("linkedin"))}` },
  ];
}

// REQ-275: solo publicados; /blog y los pilares entran solo si tienen artículos publicados.
export function blogSitemapUrls(posts: Post[], siteUrl: string): UrlEntry[] {
  const site = base(siteUrl);
  const pub = posts.filter((p) => !p.draft && pillarBySlug(p.pillar)?.status === "activo");
  if (!pub.length) return [];
  const last = (xs: Post[]) => xs.map((p) => p.updatedAt ?? p.publishedAt).sort().at(-1) ?? null;
  return [
    { loc: `${site}/blog`, lastmod: last(pub) },
    ...pillarsWithPosts(pub).map((pl) => ({ loc: `${site}${pillarPath(pl.slug)}`, lastmod: last(postsDelPilar(pl.slug, pub)) })),
    ...pub.map((p) => ({ loc: `${site}${postPath(p)}`, lastmod: p.updatedAt ?? p.publishedAt })),
  ];
}

/**
 * REQ-11272: idiomas de cada ruta de blogSitemapUrls (mismos publicados), con la misma regla de su metadata:
 * /blog y el pilar en inglés si alguna de sus entradas lo tiene (blogLangs), la entrada si tiene versión en inglés.
 */
// REQ-11272
export function blogSitemapLangs(posts: Post[]): Record<string, BlogLang[]> {
  const pub = posts.filter((p) => !p.draft && pillarBySlug(p.pillar)?.status === "activo");
  if (!pub.length) return {};
  return Object.fromEntries([
    ["/blog", blogLangs(pub)],
    ...pillarsWithPosts(pub).map((pl) => [pillarPath(pl.slug), pilarLangs(postsDelPilar(pl.slug, pub))]),
    ...pub.map((p) => [postPath(p), postLangs(p)]),
  ]);
}

const byNewest = (a: Post, b: Post) => (a.publishedAt < b.publishedAt ? 1 : a.publishedAt > b.publishedAt ? -1 : a.slug.localeCompare(b.slug));
const live = (posts: Post[]) => posts.filter((p) => !p.draft && pillarBySlug(p.pillar)?.status === "activo").sort(byNewest);

// REQ-974: URL que se avisan a IndexNow justo después de publicar una entrada.
export function blogIndexNowUrls(p: Post, siteUrl: string): string[] {
  const site = base(siteUrl);
  // REQ-11521: y la entrada en cada idioma que tiene (/en, /pt, /fr, /de, /it).
  const otros = postLangs(p).filter((l) => l !== "es").map((l) => localizedUrl(site, postPath(p), l));
  return [`${site}${postPath(p)}`, `${site}/blog`, `${site}${pillarPath(p.pillar)}`, ...otros];
}

// REQ-973 REQ-11918: entradas publicadas para llms.txt, de la más reciente a la más vieja (el tope de 20 dejaba fuera la mitad).
export const LLMS_BLOG_MAX = 200;
export function blogLlmsEntries(posts: Post[], siteUrl: string): { name: string; url: string }[] {
  const site = base(siteUrl);
  return live(posts).slice(0, LLMS_BLOG_MAX).map((p) => ({ name: p.title, url: `${site}${postPath(p)}` }));
}

// REQ-976: páginas del blog que la prueba de humo exige con BLOG_ENABLED encendida.
export const SMOKE_BLOG_POSTS = 5;
export function blogSmokePaths(posts: Post[]): string[] {
  const pub = live(posts);
  if (!pub.length) return [];
  return ["/blog", ...pillarsWithPosts(pub).map((pl) => pillarPath(pl.slug)), ...pub.slice(0, SMOKE_BLOG_POSTS).map(postPath)];
}

/**
 * REQ-11283: «Blog» en /blog (Valor Proyectos REQ-094: el índice dice qué es y quién lo edita), con las entradas
 * publicadas que la página muestra. Editor = la organización de siempre (ORG_ID); los borradores no entran.
 */
// REQ-11283
export function blogIndexJsonLd({ siteUrl, url, lang, posts }: { siteUrl: string; url: string; lang: BlogLang; posts: { title: string; path: string; publishedAt: string; draft?: boolean }[] }) {
  const site = base(siteUrl);
  return {
    "@context": "https://schema.org",
    "@type": "Blog",
    name: "Blog · Travel Puzzle",
    url,
    inLanguage: lang === "es" ? "es-MX" : lang === "en" ? "en" : blogLabels(lang).inLanguage, // REQ-11520
    publisher: { "@id": ORG_ID(site) },
    blogPost: posts.filter((p) => !p.draft).map((p) => ({ "@type": "BlogPosting", headline: p.title, url: localizedUrl(site, p.path, lang), datePublished: p.publishedAt })),
  };
}
