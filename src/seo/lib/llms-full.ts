/**
 * REQ-11162 (ola 10, anexo 4B, pieza A firmada por el PO el 10-12-2026): catálogo completo para asistentes de IA
 * (/llms-full.txt, formato llmstxt.org). Puro: recibe el árbol de destinos. Mismas reglas que el sitemap (REQ-832):
 * solo países y ciudades indexables, nunca fichas de un proveedor sin permiso de indexar (FREETOUR) ni su nombre, y
 * cada viaje propio una sola vez, en su ciudad canónica. Sin precios: el precio vive en la ficha y en su JSON-LD
 * (REQ-571), así no hay dos cifras que puedan no coincidir.
 */
import { allTours, type CountryNode, type TourCardModel } from "@/destinations/lib/catalog";
import { indexableProvider } from "./enrichment";
import { scrubName } from "@/tours/lib/provider-text";

// REQ-11197: con FREETOUR indexable, ningún texto del catálogo la nombra (D31, C3); «free tour» genérico se queda.
const clean = (s: string | null | undefined) => scrubName((s ?? "").replace(/\s+/g, " ").replace(/[[\]]/g, "").trim());

function line(site: string, t: TourCardModel): string {
  const facts = [clean(t.formato), clean(t.duration)].filter(Boolean).join(" · ");
  return `- [${clean(t.title)}](${site}${t.href})${facts ? `: ${facts}` : ""}`;
}

// REQ-11162
export function llmsFullTxt({ siteUrl, tree }: { siteUrl: string; tree: CountryNode[] }): string {
  const site = siteUrl.replace(/\/+$/, "");
  const out = [
    "# Travel Puzzle · catálogo completo",
    "",
    "> Todas las experiencias que se reservan en Travel Puzzle, por país y ciudad. Precio, horarios, idiomas y cancelación de cada una están en su ficha. Atención en español por WhatsApp.",
    "",
  ];
  for (const c of tree) {
    if (!c.indexable) continue;
    const cities: string[] = [];
    for (const ci of c.cities) {
      if (!ci.indexed) continue;
      const tours = allTours(ci).filter((t) => (t.kind === "own" ? t.href.startsWith(`${ci.href}/`) : indexableProvider(t.providerId ?? "freetour")));
      if (tours.length) cities.push(`### ${clean(ci.name)}`, "", ...tours.map((t) => line(site, t)), "");
    }
    if (cities.length) out.push(`## ${clean(c.name)}`, "", ...cities);
  }
  return out.join("\n");
}
