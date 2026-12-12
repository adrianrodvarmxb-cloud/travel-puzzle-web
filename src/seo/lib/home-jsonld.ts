/** REQ-575: JSON-LD de la home (WebSite con SearchAction + Organization). Puro. Mismo @id que /nosotros y /contacto (REQ-245). */
import { organizationJsonLd, websiteJsonLd } from "./jsonld";
import { ORG_ID } from "./pages-jsonld";
import { LEGACY_ORG_POR_PAGINA, WEBSITE_ID } from "./entidad";

// REQ-575
// REQ-11270: WebSite con @id #website e inLanguage; la Organization ya la pinta el layout en todas las páginas, así que
// aquí solo sale con LEGACY_ORG_POR_PAGINA (reversible).
export function homeJsonLd(siteUrl: string, socials: { name: string; url: string }[], legacyOrg: boolean = LEGACY_ORG_POR_PAGINA) {
  const id = ORG_ID(siteUrl);
  return [
    { ...websiteJsonLd(siteUrl), "@id": WEBSITE_ID(siteUrl), inLanguage: "es-MX", publisher: { "@id": id } },
    ...(legacyOrg ? [{ ...organizationJsonLd(siteUrl, socials.map((s) => s.url)), "@id": id }] : []),
  ];
}
