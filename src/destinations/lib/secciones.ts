/** REQ-11735 REQ-11736: qué se ve primero en las páginas de ciudad y de país. Puro: solo ordena y reparte, no quita nada. */
import { pickDestinations } from "@/home/lib/destinations";
import { conCostoPrimero, nonFreetourFirst } from "@/tours/lib/orden-origen";
import { cityToursSection, type CityNode, type CountryNode, type TourCardModel } from "./catalog";
import { cityImage, type HubCity } from "./destinos-hub";

/** Tarjetas a la vista antes de «Ver más»: tours de la ciudad, y circuitos o free tours. */
export const TOURS_VISIBLES = 12;
export const OTROS_VISIBLES = 6;
const CIUDADES_CON_FOTO = 5;

/** Toma uno de cada grupo por vuelta, conservando el orden dentro de cada grupo. */
function alternar<T>(groups: readonly (readonly T[])[]): T[] {
  const rounds = Math.max(0, ...groups.map((g) => g.length));
  return Array.from({ length: rounds }, (_, i) => groups.flatMap((g) => g.slice(i, i + 1))).flat();
}

// REQ-11735
export function separarCircuitos(tours: readonly TourCardModel[]) {
  const esCircuito = (t: TourCardModel) => t.formato === "circuito";
  return { tours: tours.filter((t) => !esCircuito(t)), circuitos: tours.filter(esCircuito) };
}

/** REQ-11735: alterna tipos de experiencia; la excursión sale de la ciudad, así que cierra cada vuelta. Los que no son FREETOUR, primero (REQ-11116). */
export function variadas(tours: readonly TourCardModel[]): TourCardModel[] {
  const byFormat = new Map<string, TourCardModel[]>();
  for (const t of tours) byFormat.set(t.formato ?? "", [...(byFormat.get(t.formato ?? "") ?? []), t]);
  const groups = [...byFormat].sort(([a], [b]) => Number(a === "excursion-dia") - Number(b === "excursion-dia")).map(([, xs]) => xs);
  return nonFreetourFirst(alternar(groups), (t) => t);
}

/** REQ-11736: ciudades con foto (mismo criterio que el inicio) y el resto como lista; todas conservan su enlace. */
export function ciudadesPais(country: CountryNode, lang: string): { principales: HubCity[]; resto: { name: string; href: string; tours: number }[] } {
  const picked = pickDestinations(country.cities.map((c) => ({
    cityId: c.id, countryId: country.id, tours: c.activeTours, cityNames: c.names ?? { [lang]: c.name }, countryNames: country.names ?? { [lang]: country.name }, sampleImage: cityImage(c),
  })), CIUDADES_CON_FOTO);
  const byId = new Map(country.cities.map((c) => [c.id, c]));
  const ids = new Set(picked.map((d) => d.cityId));
  return {
    principales: picked.map((d) => { const c = byId.get(d.cityId)!; return { name: c.name, country: "", href: c.href, tours: c.activeTours, image: d.image }; }),
    resto: country.cities.filter((c) => !ids.has(c.id)).map((c) => ({ name: c.name, href: c.href, tours: c.activeTours })),
  };
}

const conCosto = (c: CityNode) => c.paidTours.length + c.ownTrips.length;
// REQ-11960, REQ-12200: las ciudades con más experiencias con costo del mismo país, para enlazarlas desde cada ciudad (como Viator).
export function otrasCiudades(country: CountryNode, cityId: number, n = 8): { href: string; label: string }[] {
  return country.cities.filter((c) => c.id !== cityId && c.indexed).sort((a, b) => conCosto(b) - conCosto(a) || b.activeTours - a.activeTours).slice(0, n).map((c) => ({ href: c.href, label: c.name }));
}

/** REQ-11736: experiencias del país repartidas entre sus ciudades, con costo primero (REQ-11218). Un viaje que pasa por varias ciudades sale una vez. */
export function destacadasPais(country: CountryNode, n = OTROS_VISIBLES): TourCardModel[] {
  const all = alternar(country.cities.map((c) => [...variadas(cityToursSection(c, true)), ...c.freeTours]));
  const unique = [...new Map(all.map((t) => [t.id, t])).values()];
  return conCostoPrimero(unique, (t) => ({ providerId: t.providerId, kind: t.kind, price: t.price, free: t.isFreeTour })).slice(0, n);
}
