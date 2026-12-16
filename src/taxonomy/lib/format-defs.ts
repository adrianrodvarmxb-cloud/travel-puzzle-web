/**
 * REQ-1256 (D21): los tipos principales de /tours (chips y filtro «Tipo de experiencia») salen del diccionario:
 * formatos `activo` de la sección Experiencias, con su nombre corto (tarjeta y chips) y largo (filtro), en `orden_chip`.
 * Puro. Se llama en el servidor (el diccionario no viaja al navegador); al cliente solo llega esta lista.
 */
import type { Dictionary, TerminoFormato } from "../schemas/dictionary";
import { FORMATO_CARD_LABEL, FORMATO_LABEL, etiquetaEn, type Etiqueta, type FormatoFiltro } from "./filters";

export interface FormatDef { slug: string; corto: Etiqueta; largo: Etiqueta }

/** REQ-11426: pt/fr/it/de del código (el diccionario solo trae es/en); el español y el inglés siguen saliendo del diccionario. */
const otros = (l: Etiqueta | undefined) => (l ? { pt: l.pt, fr: l.fr, it: l.it, de: l.de } : {});

// REQ-1256
export function formatDefs(dict: Dictionary): FormatDef[] {
  return dict.terminos
    .filter((t): t is TerminoFormato => t.eje === "formato" && t.estado === "activo" && t.seccion === "experiencias")
    .sort((a, b) => (a.orden_chip ?? 1e3) - (b.orden_chip ?? 1e3) || (a.precedencia ?? 1e3) - (b.precedencia ?? 1e3) || a.slug.localeCompare(b.slug))
    .map((t) => ({
      slug: t.slug,
      corto: { ...otros(FORMATO_CARD_LABEL[t.slug as FormatoFiltro]), es: t.etiqueta_corta_es ?? t.termino_es, en: t.etiqueta_corta_en ?? t.termino_en }, // REQ-11426
      largo: { ...otros(FORMATO_LABEL[t.slug as FormatoFiltro]), es: t.termino_es, en: t.termino_en },
    }));
}

/** REQ-1256: nombre del idioma. REQ-11426: pt/fr/it/de con su traducción; si falta, en inglés. */
export const defLabel = (d: Etiqueta, lang: string) => etiquetaEn(d, lang);
