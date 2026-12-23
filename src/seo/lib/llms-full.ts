/**
 * REQ-11162 (ola 10, anexo 4B, pieza A firmada por el PO el 10-12-2026): catálogo completo para asistentes de IA
 * (/llms-full.txt, formato llmstxt.org). Puro: recibe el árbol de destinos y el tipo de cambio.
 * REQ-11754 (PO, 22-12-2026: «de todo el catálogo de todos los proveedores […] completa y clara»): lista TODA ficha
 * publicada, también la de ciudades chicas, con tipo y duración legibles y el mismo precio «Desde» de la tarjeta
 * (reemplaza «solo indexables» y «sin precios» de REQ-11162). Sigue: nunca un proveedor sin permiso ni el nombre de
 * FREETOUR, y cada viaje propio una sola vez, en su ciudad canónica.
 */
import { atracciones, atraccionCopy, costoDeTarjeta } from "@/destinations/lib/atracciones";
import { allTours, type CountryNode, type TourCardModel } from "@/destinations/lib/catalog";
import { indexableProvider } from "./enrichment";
import { scrubName } from "@/tours/lib/provider-text";
import { cardDuration } from "@/tours/lib/experience-card";
import { conCostoPrimero } from "@/tours/lib/orden-origen";
import { cardPrice, tourPriceLabel } from "@/tours/lib/price-label";
import { formatoCardLabel, FORMATOS_FILTRO, type FormatoFiltro } from "@/taxonomy/lib/filters";
import type { FxRates } from "@/trips/lib/money";

// REQ-11197: con FREETOUR indexable, ningún texto del catálogo la nombra (D31, C3); «free tour» genérico se queda.
const clean = (s: string | null | undefined) => scrubName((s ?? "").replace(/\s+/g, " ").replace(/[[\]]/g, "").trim());

const tipo = (t: TourCardModel) => (t.isFreeTour ? "Free tour" : (FORMATOS_FILTRO as readonly string[]).includes(t.formato ?? "") ? formatoCardLabel(t.formato as FormatoFiltro, "es") : null);

// REQ-11754: el viaje propio, en pesos finales como su tarjeta; free tour no lleva precio (lo dice su tipo).
function precio(t: TourCardModel, rates: FxRates | null): string | null {
  if (t.isFreeTour) return null;
  const own = t.ownPrice && t.ownPrice.currency !== "MXN" ? tourPriceLabel(t.ownPrice.amount, t.ownPrice.currency, rates, "es", { providerId: "propios" }) : null;
  return own ? `Desde ${own.main}` : t.kind !== "own" && !(t.price > 0) ? null : cardPrice(t, rates).main;
}

function line(site: string, t: TourCardModel, rates: FxRates | null): string {
  const facts = [tipo(t), cardDuration({ raw: t.duration, days: t.durationDays }, "es") ?? clean(t.duration), precio(t, rates)].filter(Boolean).join(" · ");
  return `- [${clean(t.title)}](${site}${t.href})${facts ? `: ${facts}` : ""}`;
}

// REQ-11162 REQ-11754
export function llmsFullTxt({ siteUrl, tree, rates = null }: { siteUrl: string; tree: CountryNode[]; rates?: FxRates | null }): string {
  const site = siteUrl.replace(/\/+$/, "");
  const out: string[] = [];
  // REQ-11919: las páginas de atracción y actividad que Google indexa, debajo de su ciudad.
  const paginas = new Map<string, string[]>();
  for (const p of atracciones(tree)) if (p.indexed) paginas.set(p.city.href, [...(paginas.get(p.city.href) ?? []), `- [${clean(atraccionCopy(p, "es", p.city.name).h1)}](${site}${p.href}): compara ${p.tours.length} opciones`]);
  let total = 0, ciudades = 0, paises = 0;
  for (const c of tree) {
    const cities: string[] = [];
    for (const ci of c.cities) {
      // REQ-12200: con costo primero; los free tours, al final de su ciudad
      const tours = conCostoPrimero(allTours(ci).filter((t) => (t.kind === "own" ? t.href.startsWith(`${ci.href}/`) : indexableProvider(t.providerId ?? "freetour"))), costoDeTarjeta);
      if (!tours.length) continue;
      total += tours.length; ciudades++;
      cities.push(`### ${clean(ci.name)}`, "", ...(paginas.get(ci.href) ?? []), ...tours.map((t) => line(site, t, rates)), "");
    }
    if (cities.length) { paises++; out.push(`## ${clean(c.name)}`, "", ...cities); }
  }
  return [
    "# Travel Puzzle · catálogo completo",
    "",
    `> Las ${total} experiencias que hoy se reservan en Travel Puzzle, en ${ciudades} ciudades de ${paises} países. Cada línea trae el tipo, la duración, el precio «Desde» en pesos mexicanos y el enlace a su ficha, con horarios, idiomas, qué incluye y cancelación. Las líneas «compara N opciones» son páginas que reúnen los tours de una atracción o actividad.`,
    "",
    "Free tour: se reserva sin pago y al final cada quien le da al guía lo que considere justo. Los precios cambian con la fecha y el tipo de cambio; el que vale es el de la ficha. Atención en español por WhatsApp.",
    "",
    ...out,
  ].join("\n");
}
