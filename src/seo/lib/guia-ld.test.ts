import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { cityGuideArticleLd, GUIDE_ANCHOR } from "./guia-ld";

const site = "https://travelpuzzle.com.mx";
const cityUrl = `${site}/destinos/fr/paris`;
const guide = {
  lang: "es" as const,
  titulo: "Guía de París: lo que conviene saber antes de tu primer viaje",
  enBreve: "París se disfruta con calma, según la [página del Louvre](https://www.louvre.fr/es).",
  publishedAt: "2026-11-07",
};

describe("REQ-11271: la guía de ciudad emite un Article con autor y editor", () => {
  it("REQ-11271: Article con headline, description en texto plano, idioma, fechas, author/publisher → #organization, mainEntityOfPage #guia y about → TouristDestination", () => {
    const a = cityGuideArticleLd({ siteUrl: site + "/", cityUrl, destinationId: `${cityUrl}#destino`, guide });
    expect(a).toEqual({
      "@context": "https://schema.org",
      "@type": "Article",
      "@id": `${cityUrl}#guia-article`,
      headline: guide.titulo,
      description: "París se disfruta con calma, según la página del Louvre.",
      inLanguage: "es-MX",
      datePublished: "2026-11-07",
      dateModified: "2026-11-07",
      author: { "@id": `${site}/#organization` },
      publisher: { "@id": `${site}/#organization` },
      mainEntityOfPage: `${cityUrl}#guia`,
      url: `${cityUrl}#guia`,
      about: { "@id": `${cityUrl}#destino` },
    });
    expect(GUIDE_ANCHOR).toBe("guia");
  });

  it("REQ-11271: la guía en inglés se marca en inglés", () => {
    expect(cityGuideArticleLd({ siteUrl: site, cityUrl: `${site}/en/destinos/fr/paris`, destinationId: "x", guide: { ...guide, lang: "en" } })).toMatchObject({ inLanguage: "en" });
  });

  it("REQ-11271: sin guía no se emite", () => {
    expect(cityGuideArticleLd({ siteUrl: site, cityUrl, destinationId: `${cityUrl}#destino`, guide: null })).toBeNull();
  });

  it("REQ-11271: la página de ciudad agrega el Article solo cuando hay guía", () => {
    const src = readFileSync("src/app/destinos/[pais]/[ciudad]/page.tsx", "utf8");
    expect(src).toContain("cityGuideArticleLd(");
  });
});
