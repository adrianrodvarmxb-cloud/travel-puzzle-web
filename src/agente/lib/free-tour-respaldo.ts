/**
 * REQ-11742 (Adri, 24-12-2026: «se puede que comparta freetours solo cuando no exista una experiencia de cobro??»): el
 * conector público busca primero lo que tiene costo y solo sin ello muestra free tours. Permiso: soporte de FREETOUR,
 * 2-12-2026, pregunta 4 (docs/freetour/autorizaciones.md). Puro: la búsqueda llega por parámetro.
 */
import type { ResultadoAgente } from "../buscar";
import type { CityNode, CountryNode } from "@/destinations/lib/catalog";
import { costoDeTarjeta } from "@/destinations/lib/atracciones";
import { isNonFreetour } from "@/tours/lib/orden-origen";
import { fold } from "@/search/lib/normalize";
import { GENERIC, STOPWORDS } from "@/search/lib/words";

const frase = (s: string) => ` ${fold(s).split(/[^a-z0-9]+/).filter(Boolean).join(" ")} `;
const nombra = (texto: string, lugar: string) => frase(texto).includes(frase(lugar.replace(/\([^)]*\)/g, ""))); // «Cartagena (CO)» = «cartagena»
const conCosto = (c: CityNode) => c.ownTrips.length + c.transportTrips.length > 0 || [...c.paidTours, ...c.freeTours].some((t) => isNonFreetour(costoDeTarjeta(t)));

/** La ciudad (o, si no nombra ninguna, el país) de la consulta donde solo hay tours de FREETOUR; null si hay algo con costo o no nombra un lugar. */
// REQ-11742
export function lugarSoloFreeTour(tree: CountryNode[], q: string): string | null {
  const nombrados = <T extends { name: string }>(xs: T[]) => xs.filter((x) => nombra(q, x.name));
  // REQ-12429: «tours en …» nombra el producto; la ciudad de Tours solo cuenta si la consulta dice también su país.
  const ciudades = tree.flatMap((p) => nombrados(p.cities).filter((c) => fold(c.name) !== "tours" || nombra(q, p.name)));
  if (ciudades.length) return ciudades.some(conCosto) ? null : ciudades[0].name;
  const paises = nombrados(tree);
  return paises.length && !paises.some((p) => p.cities.some(conCosto)) ? paises[0].name : null;
}

// REQ-11742
export async function buscarConRespaldo(q: string, tree: CountryNode[], buscar: { conCosto(q: string): Promise<ResultadoAgente[]>; freeTours(q: string): Promise<ResultadoAgente[]> }): Promise<ResultadoAgente[]> {
  const lugar = lugarSoloFreeTour(tree, q);
  const enLugar = (x: ResultadoAgente) => !lugar || [x.titulo, x.lugares, ...x.ciudades].some((t) => nombra(t, lugar));
  // Sin nada con costo en el lugar que pidió, un tour de otra ciudad que solo comparte una palabra («nocturno») no cuenta.
  const pagados = (await buscar.conCosto(q)).filter(enLugar);
  // REQ-12397: «islas del rosario» solo comparte palabras sueltas con lo hallado; si otro tour con costo la nombra entera, ese es el que pidió.
  const pedidas = frase(q).split(" ").filter((w) => w && !STOPWORDS.has(w) && !GENERIC.has(w));
  const cumple = (x: ResultadoAgente) => { const t = frase([x.titulo, x.resumen, x.lugares, ...x.ciudades].join(" ")); return pedidas.every((w) => t.includes(` ${w} `)); };
  if (pagados.length && (pedidas.length < 2 || pagados.some(cumple))) return pagados;
  if (pagados.length) { const nombrados = (await buscar.freeTours(q)).filter((x) => nombra(x.titulo, q) && x.precio && !/^free tour/i.test(x.precio)); return nombrados.length ? nombrados : pagados; }
  const libres = (await buscar.freeTours(q)).filter(enLugar);
  return libres.length || !lugar ? libres : (await buscar.freeTours(lugar)).filter(enLugar);
}
