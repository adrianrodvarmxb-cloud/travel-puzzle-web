/**
 * REQ-12334 · «por grupo» solo no se entiende (PO, 23-12-2026): se dice cuántas personas cubre.
 * UX-101 (NN, «speak the users' language»; la forma «per group (1-7 passengers)» es la de tangol.com). Puro.
 */
import type { FichaLang, FichaPrice } from "./model";

const HASTA: Record<FichaLang, (n: number) => string> = {
  es: (n) => `por grupo de hasta ${n} personas`,
  en: (n) => `per group of up to ${n} people`,
  pt: (n) => `por grupo de até ${n} pessoas`,
  fr: (n) => `par groupe jusqu’à ${n} personnes`,
  de: (n) => `pro Gruppe bis ${n} Personen`,
  it: (n) => `a gruppo fino a ${n} persone`,
};

// REQ-12334
export function unidadPrecio(p: FichaPrice, textos: Record<FichaPrice["per"], string>, lang: FichaLang): string {
  return p.per === "group" && p.upTo ? (HASTA[lang] ?? HASTA.en)(p.upTo) : textos[p.per];
}
