/**
 * REQ-11271: Article de la guía propia de una ciudad (/destinos/[pais]/[ciudad]#guia). Puro.
 * Se usa Article y no «TravelGuide»: schema.org no tiene ese tipo (Guide sigue en pending) y Google solo reconoce
 * Article/NewsArticle/BlogPosting para autoría y fechas. Las guías las firma el equipo editorial (author "editorial"),
 * así que author y publisher apuntan a la Organization `#organization`; nunca una persona inventada.
 */
import { plainText } from "@/blog/lib/inline";
import { ORG_ID } from "./pages-jsonld";

export const GUIDE_ANCHOR = "guia";

export interface GuideLdInput {
  lang: string;
  titulo: string;
  enBreve: string;
  publishedAt: string;
  updatedAt?: string;
}

// REQ-11271
export function cityGuideArticleLd({ siteUrl, cityUrl, destinationId, guide }: { siteUrl: string; cityUrl: string; destinationId: string; guide: GuideLdInput | null }) {
  if (!guide) return null;
  const org = { "@id": ORG_ID(siteUrl) };
  const at = `${cityUrl}#${GUIDE_ANCHOR}`;
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    "@id": `${cityUrl}#guia-article`,
    headline: guide.titulo,
    description: plainText(guide.enBreve),
    inLanguage: guide.lang === "es" ? "es-MX" : guide.lang,
    datePublished: guide.publishedAt,
    dateModified: guide.updatedAt ?? guide.publishedAt,
    author: org,
    publisher: org,
    mainEntityOfPage: at,
    url: at,
    about: { "@id": destinationId },
  };
}
