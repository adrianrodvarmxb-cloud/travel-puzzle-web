import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { helpFaqJsonLd } from "./jsonld";
import { faqTopics } from "@/help/lib/faq";
import { blogIndexJsonLd } from "@/blog/lib/seo";
import { ORG_ID } from "./pages-jsonld";

const site = "https://travelpuzzle.com.mx";

// REQ-11283: como en Valor Proyectos (REQ-093 y REQ-094: FAQPage con las preguntas visibles; CollectionPage/Blog en
// los índices), los datos estructurados describen lo que ya se ve en /ayuda y en /blog.
describe("REQ-11283: FAQPage del centro de ayuda", () => {
  it("REQ-11283: una Question por cada pregunta visible de /ayuda, con su respuesta tal cual", () => {
    const items = faqTopics("es").flatMap((t) => t.items);
    const ld = helpFaqJsonLd(faqTopics("es"));
    expect(ld["@type"]).toBe("FAQPage");
    expect(ld.mainEntity).toHaveLength(items.length);
    expect(ld.mainEntity[0]).toEqual({ "@type": "Question", name: items[0].q, acceptedAnswer: { "@type": "Answer", text: items[0].a } });
  });

  it("REQ-11283: no nombra a ningún proveedor", () => {
    expect(JSON.stringify(helpFaqJsonLd(faqTopics("es")))).not.toMatch(/freetour|tangol|bigbus|big bus/i);
  });

  it("REQ-11283: /ayuda pinta la FAQPage (sin migas: la página no las muestra)", () => {
    expect(readFileSync("src/app/ayuda/page.tsx", "utf8")).toContain("helpFaqJsonLd(faqTopics('es'))");
  });
});

describe("REQ-11283: Blog en el índice del blog", () => {
  const posts = [
    { title: "Cómo llegar a Machu Picchu", path: "/blog/peru/como-llegar", publishedAt: "2026-12-01", draft: false },
    { title: "Borrador", path: "/blog/peru/borrador", publishedAt: "2026-12-02", draft: true },
  ];

  it("REQ-11283: Blog con el editor de siempre (la organización) y solo las entradas publicadas", () => {
    const ld = blogIndexJsonLd({ siteUrl: `${site}/`, url: `${site}/blog`, lang: "es", posts });
    expect(ld).toMatchObject({ "@type": "Blog", url: `${site}/blog`, inLanguage: "es-MX", publisher: { "@id": ORG_ID(site) } });
    expect(ld.blogPost).toEqual([{ "@type": "BlogPosting", headline: "Cómo llegar a Machu Picchu", url: `${site}/blog/peru/como-llegar`, datePublished: "2026-12-01" }]);
  });

  it("REQ-11283: en inglés, las URL y el idioma del índice en inglés", () => {
    const ld = blogIndexJsonLd({ siteUrl: site, url: `${site}/en/blog`, lang: "en", posts });
    expect(ld.inLanguage).toBe("en");
    expect(ld.blogPost[0].url).toBe(`${site}/en/blog/peru/como-llegar`);
  });

  it("REQ-11283: /blog pinta el Blog junto a sus migas", () => {
    expect(readFileSync("src/app/blog/page.tsx", "utf8")).toContain("blogIndexJsonLd(");
  });
});
