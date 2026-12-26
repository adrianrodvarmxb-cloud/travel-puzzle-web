/**
 * REQ-12334 · Un precio de grupo dice «en total» y para cuántas personas es (UX-101; texto aprobado por el PO el
 * 24-12-2026: «por grupo» no se entendía). Puro.
 */
import { GRUPO_COPY } from "@/booking/lib/grupo-copy";
import type { FichaLang, FichaPrice } from "./model";

// REQ-12334
export function unidadPrecio(p: FichaPrice, textos: Record<FichaPrice["per"], string>, lang: FichaLang): string {
  if (p.per !== "group" || !p.upTo) return textos[p.per];
  const c = GRUPO_COPY[lang] ?? GRUPO_COPY.en;
  const rango = c.rango(p.upTo);
  return `${c.total}, ${rango.charAt(0).toLowerCase()}${rango.slice(1)}`;
}
