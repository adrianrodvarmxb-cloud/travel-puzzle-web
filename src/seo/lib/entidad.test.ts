import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { AUTHORS } from "@/blog/content/authors";
import { blogPostingJsonLd } from "@/blog/lib/seo";
import { homeJsonLd } from "./home-jsonld";
import { siteOrganizationLd } from "./listing-ld";
import { LEGACY_ORG_POR_PAGINA, WEBSITE_ID, founderRefs, personId, personLd, sitePeople, siteEntityGraph } from "./entidad";

const site = "https://travelpuzzle.com.mx";
const ORG = `${site}/#organization`;
const socials = [{ name: "Instagram", url: "https://www.instagram.com/travelpuzzle" }];
type Node = Record<string, unknown> & { "@id"?: string; "@type"?: string };
const ids = (xs: unknown[]) => (xs as Node[]).map((x) => x["@id"]).filter(Boolean);

describe("REQ-11270: una sola entidad de negocio con founder y personas con @id estable", () => {
  it("REQ-11270: las personas salen de authors.ts (solo kind Person), con @id en /nosotros/#<slug>, jobTitle tal cual y worksFor → #organization", () => {
    const people = sitePeople();
    expect(people.map((a) => a.id)).toEqual(["claudia", "adrian"]);
    expect(personId(site + "/", AUTHORS.claudia)).toBe(`${site}/nosotros/#claudia-leticia-rodriguez-laveaga`);
    expect(personId(site, AUTHORS.adrian)).toBe(`${site}/nosotros/#adrian-rodvar`);
    const p = personLd(site, AUTHORS.adrian);
    expect(p).toEqual({
      "@context": "https://schema.org",
      "@type": "Person",
      "@id": `${site}/nosotros/#adrian-rodvar`,
      name: "Adrián Rodvar",
      jobTitle: "Co-Founder & Growth Marketing Director", // REQ-11841
      worksFor: { "@id": ORG },
      sameAs: ["https://www.linkedin.com/in/adrianrodvar/"], // REQ-11841
    });
    expect(personLd(site, AUTHORS.claudia)).toMatchObject({ name: "Claudia Leticia Rodríguez Laveaga", jobTitle: "CEO & Founder" }); // REQ-11508
  });

  it("REQ-11270: sameAs de una persona solo con URLs https reales (nunca se inventa)", () => {
    const a = { ...AUTHORS.adrian, sameAs: ["https://www.linkedin.com/in/x", "javascript:alert(1)", "http://inseguro.mx"] };
    expect(personLd(site, a).sameAs).toEqual(["https://www.linkedin.com/in/x"]);
    expect(personLd(site, AUTHORS.claudia)).not.toHaveProperty("sameAs"); // REQ-11841: su perfil solo con su OK
  });

  it("REQ-11270, REQ-11841: founder = quien tiene «Founder» en su cargo: los dos socios fundadores, como en /nosotros", () => {
    expect(founderRefs(site)).toEqual([{ "@id": `${site}/nosotros/#claudia-leticia-rodriguez-laveaga` }, { "@id": `${site}/nosotros/#adrian-rodvar` }]);
  });

  it("REQ-11270: el grafo del sitio (layout) trae la Organization una sola vez, con founder, y los nodos Person que resuelven sus @id", () => {
    const g = siteEntityGraph(siteOrganizationLd(site, socials), site) as Node[];
    const orgs = g.filter((x) => x["@type"] === "Organization");
    expect(orgs).toHaveLength(1);
    expect(orgs[0]).toMatchObject({ "@id": ORG, founder: [{ "@id": `${site}/nosotros/#claudia-leticia-rodriguez-laveaga` }, { "@id": `${site}/nosotros/#adrian-rodvar` }] });
    expect((orgs[0].sameAs as string[]).filter((u) => u.includes("linkedin"))).toEqual(["https://www.linkedin.com/company/travel-puzzle/"]); // REQ-11841
    const persons = g.filter((x) => x["@type"] === "Person");
    expect(persons.map((x) => x["@id"])).toEqual([`${site}/nosotros/#claudia-leticia-rodriguez-laveaga`, `${site}/nosotros/#adrian-rodvar`]);
    for (const ref of orgs[0].founder as { "@id": string }[]) expect(ids(g)).toContain(ref["@id"]);
  });

  it("REQ-11841: el LinkedIn de Adri va en su ficha y el de Claudia no, sin su OK", () => {
    expect(personLd(site, AUTHORS.adrian)).toMatchObject({ sameAs: ["https://www.linkedin.com/in/adrianrodvar/"] });
    expect(personLd(site, AUTHORS.claudia)).not.toHaveProperty("sameAs");
  });

  it("REQ-11270: la Organization del layout lleva el contactPoint que antes repetían /nosotros y /contacto", () => {
    const o = siteOrganizationLd(site, socials, { whatsapp: "5215512345678", email: "hola@travelpuzzle.com.mx" });
    expect(o).toMatchObject({ "@id": ORG, contactPoint: { "@type": "ContactPoint", telephone: "+5215512345678", email: "hola@travelpuzzle.com.mx" } });
    expect(siteOrganizationLd(site, socials)).not.toHaveProperty("contactPoint");
  });

  it("REQ-11270: la home ya no repite la Organization (la pone el layout) y su WebSite lleva @id #website, publisher e inLanguage", () => {
    expect(LEGACY_ORG_POR_PAGINA).toBe(false);
    const home = homeJsonLd(site, socials) as Node[];
    expect(home.filter((x) => x["@type"] === "Organization")).toHaveLength(0);
    expect(home).toHaveLength(1);
    expect(home[0]).toMatchObject({ "@type": "WebSite", "@id": WEBSITE_ID(site), publisher: { "@id": ORG }, inLanguage: "es-MX" });
    expect(WEBSITE_ID(site + "/")).toBe(`${site}/#website`);
    // Página completa = layout + home: una sola Organization.
    const page = [...siteEntityGraph(siteOrganizationLd(site, socials), site), ...home] as Node[];
    expect(page.filter((x) => x["@type"] === "Organization")).toHaveLength(1);
  });

  it("REQ-11270: el layout pinta el grafo y /nosotros, /contacto e inicio esconden su Organization tras LEGACY_ORG_POR_PAGINA", () => {
    const layout = readFileSync("src/app/layout.tsx", "utf8");
    expect(layout).toContain("siteEntityGraph(");
    expect(layout).toContain("siteOrganizationLd(");
    for (const f of ["src/app/nosotros/page.tsx", "src/app/contacto/page.tsx"]) {
      const src = readFileSync(f, "utf8");
      expect(src, f).toMatch(/LEGACY_ORG_POR_PAGINA\s*\?\s*\[organizationWithContactJsonLd\(/);
    }
  });

  it("REQ-11270: BlogPosting.author referencia la Person por @id (mismo que el grafo) y publisher → #organization", () => {
    const post = { slug: "x", title: "T", summary: "S", pillar: "destinos", publishedAt: "2026-11-01", draft: false } as unknown as Parameters<typeof blogPostingJsonLd>[0];
    const j = blogPostingJsonLd(post, AUTHORS.claudia, site);
    expect(j.author).toMatchObject({ "@type": "Person", "@id": `${site}/nosotros/#claudia-leticia-rodriguez-laveaga`, name: "Claudia Leticia Rodríguez Laveaga" });
    expect(ids(siteEntityGraph(siteOrganizationLd(site, socials), site))).toContain((j.author as Node)["@id"]);
    expect(j.publisher).toEqual({ "@id": ORG });
    // REQ-971: el equipo editorial sigue como Organization ligada a #organization (sin persona inventada).
    const e = blogPostingJsonLd(post, AUTHORS.editorial, site);
    expect(e.author).toMatchObject({ "@type": "Organization", parentOrganization: { "@id": ORG } });
  });
});
