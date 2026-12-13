/**
 * REQ-10802 · Qué texto legal se muestra en cada idioma. Puro: recibe el español vigente y la traducción ya cargada.
 * - Español, o un idioma sin traducción: null (la página muestra el español).
 * - Si el español cambió después de traducir (la huella no coincide): null. Nunca se muestra una traducción vieja;
 *   se muestra el español, que es el que manda (§J). `npx tsx src/scripts/legal-traducciones.ts` dice cuáles rehacer.
 */
import { AVISO_J, ENLACE_ESPANOL, TITULOS, type TitulosDoc } from "./aviso";
import { huella } from "./huella";
import type { DocumentoLegal, IdiomaTraducido, TraduccionesIdioma } from "./tipos";

export type { DocumentoLegal, IdiomaTraducido, TraduccionesIdioma } from "./tipos";
export { AVISO_J, AVISO_J_ES } from "./aviso";
export { huella } from "./huella";

export const IDIOMAS_TRADUCIDOS: readonly IdiomaTraducido[] = ["en", "pt", "fr", "de", "it"];

export function esIdiomaTraducido(lang: string): lang is IdiomaTraducido {
  return (IDIOMAS_TRADUCIDOS as readonly string[]).includes(lang);
}

export interface VersionTraducida extends TitulosDoc {
  lang: IdiomaTraducido;
  /** Texto marcado ("## ", "### ", "- "), listo para toBlocks. */
  markup: string;
  /** §J en el idioma: va al inicio y al pie. */
  aviso: string;
  enlaceEspanol: string;
}

// REQ-10802
export function versionTraducida(doc: DocumentoLegal, lang: string, espanolVigente: string, tr: TraduccionesIdioma | null | undefined): VersionTraducida | null {
  if (!esIdiomaTraducido(lang) || !tr) return null;
  const t = tr[doc];
  if (!t || t.fuente !== huella(espanolVigente)) return null;
  return { lang, markup: t.texto, aviso: AVISO_J[lang], enlaceEspanol: ENLACE_ESPANOL[lang], ...TITULOS[lang][doc] };
}

/** Las traducciones que quedaron viejas frente al español vigente (para el script de revisión). */
// REQ-10802
export function traduccionesViejas(espanol: Record<DocumentoLegal, string>, todas: Partial<Record<IdiomaTraducido, TraduccionesIdioma>>): string[] {
  const out: string[] = [];
  for (const lang of IDIOMAS_TRADUCIDOS) for (const doc of Object.keys(espanol) as DocumentoLegal[]) {
    if (todas[lang]?.[doc]?.fuente !== huella(espanol[doc])) out.push(`${lang}/${doc}`);
  }
  return out;
}
