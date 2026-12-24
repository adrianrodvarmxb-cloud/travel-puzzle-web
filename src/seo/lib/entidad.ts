/**
 * REQ-11270: una sola entidad de negocio en todo el sitio (como en Valor Proyectos). Puro.
 * - La Organization `#organization` sale una sola vez por página, desde el layout, con `founder`.
 * - Las personas (authors.ts, solo `kind: "Person"`) son Person con @id estable `<sitio>/nosotros/#<slug>`, jobTitle tal
 *   cual y worksFor → `#organization`. Solo datos que ya están en el repo: sameAs solo con URLs https reales.
 * - El autor de los artículos referencia ese mismo @id; el WebSite tiene su @id `#website`.
 */
import { AUTHORS, type Author } from "@/blog/content/authors";
import { ORG_ID } from "./pages-jsonld";

const CTX = "https://schema.org";
const base = (u: string) => u.replace(/\/+$/, "");
const HTTPS = /^https:\/\/[^\s]+$/;

/**
 * REQ-11270: la home, /nosotros y /contacto ya no repiten la Organization (la pinta el layout en todas las páginas).
 * Reversible: en `true` vuelven a emitir la suya, como antes.
 */
export const LEGACY_ORG_POR_PAGINA = false;

// REQ-11270
export const WEBSITE_ID = (siteUrl: string) => `${base(siteUrl)}/#website`;

const slug = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

// REQ-11270
export const personId = (siteUrl: string, a: Pick<Author, "name">) => `${base(siteUrl)}/nosotros/#${slug(a.name)}`;

// REQ-11270: las personas del sitio = autores Person de authors.ts (el equipo editorial es Organization y no entra).
export function sitePeople(authors: Record<string, Author> = AUTHORS): Author[] {
  return Object.values(authors).filter((a) => a.kind === "Person");
}

// REQ-11270
export function personLd(siteUrl: string, a: Author) {
  const sameAs = a.sameAs.filter((s) => HTTPS.test(s));
  return {
    "@context": CTX,
    "@type": "Person",
    "@id": personId(siteUrl, a),
    name: a.name,
    ...(a.jobTitle ? { jobTitle: a.jobTitle } : {}),
    worksFor: { "@id": ORG_ID(siteUrl) },
    ...(sameAs.length ? { sameAs } : {}),
  };
}

/** REQ-11270: fundadores = personas cuyo cargo dice «Founder» (dato de authors.ts; no se infiere de nada más). */
export function founderRefs(siteUrl: string, people: Author[] = sitePeople()) {
  return people.filter((a) => /\bfounder\b/i.test(a.jobTitle ?? "")).map((a) => ({ "@id": personId(siteUrl, a) }));
}

/** REQ-11841: página de empresa de Travel Puzzle en LinkedIn; va solo en el marcado. */
const LINKEDIN_EMPRESA = "https://www.linkedin.com/company/travel-puzzle/";

/** REQ-11270: grafo del layout: la Organization (con founder) y los nodos Person completos a los que apuntan los @id. */
export function siteEntityGraph<O extends { sameAs: string[] }>(org: O, siteUrl: string, people: Author[] = sitePeople()) {
  const founder = founderRefs(siteUrl, people);
  return [{ ...org, sameAs: [...org.sameAs, LINKEDIN_EMPRESA], ...(founder.length ? { founder } : {}) }, ...people.map((a) => personLd(siteUrl, a))];
}
