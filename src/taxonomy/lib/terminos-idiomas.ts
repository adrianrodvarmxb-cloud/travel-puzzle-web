/**
 * REQ-11426 (construye REQ-10631): pt/fr/it/de de los términos del diccionario que se pintan fuera del filtro de /tours
 * (bloque de taxonomía de la tarjeta, la ficha y el marcado). El diccionario trae es/en; aquí solo se suman los otros cuatro
 * idiomas, con los nombres que usan los referentes (GetYourGuide, Viator, Civitatis). Puro.
 */
import { ATRIBUTO_LABEL, TEMA_LABEL, etiquetaEn, type Etiqueta, type Etiqueta6 } from "./filters";

type Otros = Record<"pt" | "fr" | "it" | "de", string>;

/** Formatos que no son de /tours (viven en /traslados, REQ-261), con es/en del diccionario. */
export const OTROS_FORMATOS_LABEL: Record<"traslado" | "transporte" | "alquiler" | "crucero", Etiqueta6> = {
  traslado: { es: "Traslado", en: "Transfer", pt: "Traslado", fr: "Transfert", it: "Transfer", de: "Transfer" },
  transporte: { es: "Transporte turístico", en: "Hop-on hop-off & transport", pt: "Ônibus turístico e transporte", fr: "Bus touristique et transport", it: "Bus turistico e trasporti", de: "Hop-on-Hop-off & Transport" },
  alquiler: { es: "Renta", en: "Rentals", pt: "Aluguel", fr: "Location", it: "Noleggio", de: "Vermietung" },
  crucero: { es: "Crucero", en: "Cruise", pt: "Cruzeiro", fr: "Croisière", it: "Crociera", de: "Kreuzfahrt" },
};

/** Temas y atributos visibles en el bloque que no están en TEMA_LABEL / ATRIBUTO_LABEL. */
const EXTRA: Record<string, Otros> = {
  "tema:urbano": { pt: "Cidade e bairros", fr: "Ville et quartiers", it: "Città e quartieri", de: "Stadt & Viertel" },
  "atributo:privado": { pt: "Privado", fr: "Privé", it: "Privato", de: "Privat" },
  "atributo:con-traslado": { pt: "Com traslado", fr: "Transfert inclus", it: "Transfer incluso", de: "Mit Transfer" },
  "atributo:cancelacion-gratis": { pt: "Cancelamento grátis", fr: "Annulation gratuite", it: "Cancellazione gratuita", de: "Kostenlose Stornierung" },
  "atributo:favorito": { pt: "Favorito dos viajantes", fr: "Favori des voyageurs", it: "Preferito dai viaggiatori", de: "Beliebt bei Reisenden" },
};

const conOtros = (l: Etiqueta6): Otros => ({ pt: l.pt, fr: l.fr, it: l.it, de: l.de });

/** pt/fr/it/de de un término (eje:slug); undefined si no hay traducción (entonces queda el inglés del diccionario). */
// REQ-11426
export function otrosIdiomas(eje: string, slug: string): Otros | undefined {
  if (eje === "tema" && slug in TEMA_LABEL) return conOtros(TEMA_LABEL[slug as keyof typeof TEMA_LABEL]);
  if (eje === "atributo" && slug in ATRIBUTO_LABEL) return conOtros(ATRIBUTO_LABEL[slug as keyof typeof ATRIBUTO_LABEL]);
  if (eje === "formato" && slug in OTROS_FORMATOS_LABEL) return conOtros(OTROS_FORMATOS_LABEL[slug as keyof typeof OTROS_FORMATOS_LABEL]);
  return EXTRA[`${eje}:${slug}`];
}

/** Nombre del término en el idioma pedido: es/en del diccionario; pt/fr/it/de de aquí o, si falta, en inglés. */
// REQ-11426
export function nombreTermino(eje: string, slug: string, t: { termino_es?: string; termino_en?: string }, lang: string): string {
  const es = t.termino_es ?? "";
  const en = t.termino_en ?? es;
  return etiquetaEn({ es, en, ...(otrosIdiomas(eje, slug) ?? {}) }, lang);
}
