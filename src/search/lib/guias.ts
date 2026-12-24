/**
 * REQ-11820 (PO, 22-12-2026: «todas las páginas que estamos haciendo deben estar en el buscador»): guías por país,
 * guías de ciudad y artículos del blog en las sugerencias. Puro: recibe la lista ya en el idioma.
 */
import { fold } from "./normalize";
import { GENERIC, STOPWORDS } from "./words";

export interface GuiaSugerida { label: string; href: string; /** Palabras extra con las que se busca (término objetivo, país). */ terminos?: string }
export const MAX_GUIAS = 3;

/** Las que traen todas las palabras escritas; el orden de `guias` desempata (guías de país, de ciudad y luego artículos). */
// REQ-11820
export function sugerirGuias(guias: GuiaSugerida[], q: string, max = MAX_GUIAS): GuiaSugerida[] {
  const buscadas = fold(q).split(" ").filter((w) => w && !STOPWORDS.has(w) && !GENERIC.has(w));
  if (!buscadas.length) return [];
  return guias.filter((g) => {
    const w = fold(`${g.label} ${g.terminos ?? ""} guia guias guide viaje viajes trip`).split(" ");
    return buscadas.every((b) => w.some((x) => x.startsWith(b)));
  }).slice(0, max);
}
