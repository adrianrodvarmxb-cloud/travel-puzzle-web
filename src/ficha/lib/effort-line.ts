/**
 * REQ-10996 · Pedido de ficha D4 (PO, 30-11-2026): cuando el proveedor manda como «requisito» solo un nivel de
 * esfuerzo («Bajo.»), la ficha lo muestra como «Esfuerzo físico: bajo» en vez de «Requisitos: Bajo.». Cualquier otro
 * requisito se deja tal cual. Puro.
 */
import type { FichaLang } from "./model";

const LEVEL: Record<string, Record<FichaLang, string>> = {
  bajo: { es: "bajo", en: "low", pt: "baixo", fr: "faible", de: "gering", it: "basso" },
  medio: { es: "medio", en: "medium", pt: "médio", fr: "moyen", de: "mittel", it: "medio" },
  alto: { es: "alto", en: "high", pt: "alto", fr: "élevé", de: "hoch", it: "alto" },
};
const LABEL: Record<FichaLang, string> = { es: "Esfuerzo físico", en: "Physical effort", pt: "Esforço físico", fr: "Effort physique", de: "Körperliche Anstrengung", it: "Sforzo fisico" };
const WORDS: Record<string, keyof typeof LEVEL> = {
  bajo: "bajo", baja: "bajo", leve: "bajo", facil: "bajo", low: "bajo", easy: "bajo",
  medio: "medio", media: "medio", moderado: "medio", moderada: "medio", intermedio: "medio", intermedia: "medio", medium: "medio", moderate: "medio",
  alto: "alto", alta: "alto", exigente: "alto", dificil: "alto", high: "alto", hard: "alto",
};
const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[.\s]+$/g, "").trim();

/** Un solo nivel («Bajo.») → «Esfuerzo físico: bajo»; lo demás, igual. */
// REQ-10996
export function effortLine(requirements: string[], lang: FichaLang): string[] {
  return requirements.map((line) => {
    const key = WORDS[norm(line)];
    if (!key) return line;
    const l = (LEVEL[key][lang] ?? LEVEL[key].es);
    return `${LABEL[lang] ?? LABEL.es}: ${l}`;
  });
}
