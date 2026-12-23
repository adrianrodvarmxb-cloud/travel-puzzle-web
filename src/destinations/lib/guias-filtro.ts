import { normalize } from "@/catalog/lib/query";
import type { GuideCountry } from "./guias-index";

// REQ-11942: si coincide el país salen todas sus ciudades; si no, solo las que coinciden. Puro.
export function filtrarGuias(index: GuideCountry[], q: string): GuideCountry[] {
  const t = normalize(q);
  if (!t) return index;
  return index
    .map((c) => (normalize(c.name).includes(t) ? c : { ...c, cities: c.cities.filter((x) => normalize(x.nombre).includes(t)) }))
    .filter((c) => c.cities.length);
}
