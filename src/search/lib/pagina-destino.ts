/**
 * REQ-11759 (PO, 22-12-2026: «Sí, buscador e índice»): el buscador lleva a la página de la ciudad, del país o de la
 * atracción, como los referentes. Puro: recibe el árbol de destinos en español (nombres de atracción en es y en).
 */
import { atraccionNombre, atracciones, atraccionesPorNombre, type AtraccionPagina } from "@/destinations/lib/atracciones";
import type { Atraccion } from "@/destinations/lib/atracciones-lista";
import type { CountryNode } from "@/destinations/lib/catalog";
import { fold } from "./normalize";
import { GENERIC, STOPWORDS } from "./words";

/** Tope de cada tipo: hasta 6 atracciones y hasta 6 actividades; la lista final las recorta (repartir). */
export const MAX_ATRACCIONES = 6;

const palabras = (s: string) => fold(s).split(/[^a-z0-9]+/).filter(Boolean);
/** Sin palabras vacías ni genéricas: «tours en barco en París» → barco, paris. */
const conContenido = (s: string) => palabras(s).filter((w) => !STOPWORDS.has(w) && !GENERIC.has(w) && w !== "desde" && w !== "from");

/** Nombre de la ciudad y del país de cada atracción en los idiomas de `trees`. */
function lugares(trees: CountryNode[][]) {
  const ciudades = new Map<string, string[]>(), paises = new Map<string, string[]>();
  const pon = (m: Map<string, string[]>, k: string, v: string) => m.set(k, [...(m.get(k) ?? []), v]);
  for (const c of trees.flat()) { pon(paises, c.slug, c.name); for (const ci of c.cities) pon(ciudades, `${c.slug}/${ci.slug}`, ci.name); }
  return (a: Atraccion) => ({ ciudad: ciudades.get(`${a.pais}/${a.ciudad}`) ?? [], pais: paises.get(a.pais) ?? [] });
}

/**
 * Atracciones y actividades que coinciden (la última palabra puede ir a medias): por su nombre («torre eiffel»), por su
 * nombre y su lugar («safaris en kenia») o solo por su ciudad («nairobi»). Primero las que coinciden por nombre.
 */
// REQ-11759 REQ-11820
export function sugerirAtracciones(trees: CountryNode[][], q: string, max = MAX_ATRACCIONES): AtraccionPagina[] {
  const buscadas = conContenido(q);
  if (!buscadas.length) return [];
  const lugar = lugares(trees);
  const empieza = (b: string, textos: string[]) => textos.some((t) => palabras(t).some((x) => x.startsWith(b)));
  const porNombre = new Set<Atraccion>();
  const hits = atraccionesPorNombre(trees[0] ?? [], (nombres, a) => {
    const { ciudad, pais } = lugar(a);
    // «snorkel» o «food tour» también encuentran su actividad: vale el mismo patrón que junta sus tours.
    const resto = a.actividad ? conContenido(fold(q).replace(new RegExp(`(?:${a.titulo.source})[a-z]*`), " ")) : buscadas;
    const pideActividad = !!a.actividad && a.titulo.test(fold(q));
    const nombrado = pideActividad || buscadas.some((b) => empieza(b, nombres));
    if (nombrado) porNombre.add(a);
    const donde = nombrado ? [...nombres, ...ciudad, ...pais] : ciudad;
    return (pideActividad ? resto : buscadas).every((b) => empieza(b, donde));
  });
  const orden = hits.sort((a, b) => Number(porNombre.has(b.atraccion)) - Number(porNombre.has(a.atraccion)));
  return [...orden.filter((a) => !a.atraccion.actividad).slice(0, max), ...orden.filter((a) => a.atraccion.actividad).slice(0, max)];
}

/** La página cuyo nombre es exactamente lo escrito; null si no hay o si dos ciudades se llaman igual (ahí conviene la lista). */
// REQ-11759
export function paginaExacta(trees: CountryNode[][], q: string): string | null {
  const f = fold(q).trim();
  if (!f) return null;
  const unica = (hrefs: string[]) => { const s = new Set(hrefs); return s.size === 1 ? [...s][0] : null; };
  const ciudades = trees.flatMap((t) => t.flatMap((c) => c.cities.filter((ci) => ci.activeTours > 0 && fold(ci.name).trim() === f).map((ci) => ci.href)));
  if (ciudades.length) return unica(ciudades);
  const paises = trees.flatMap((t) => t.filter((c) => fold(c.name).trim() === f).map((c) => c.href));
  if (paises.length) return unica(paises);
  const lugar = lugares(trees);
  return unica(atraccionesPorNombre(trees[0] ?? [], (nombres, a) => // REQ-11820: también «Safaris en Nairobi»
    nombres.some((n) => fold(n) === f || lugar(a).ciudad.some((c) => [`${n} ${c}`, `${n} en ${c}`, `${n} in ${c}`, `${n} desde ${c}`, `${n} from ${c}`].some((x) => fold(x) === f)))).map((a) => a.href));
}

/** Bloque de /destinos: las atracciones con más tours, a lo más `porCiudad` de cada ciudad para que haya variedad. */
// REQ-11759
export function atraccionesDestacadas(tree: CountryNode[], max = 24, porCiudad = 2): AtraccionPagina[] {
  const n = new Map<string, number>();
  return atracciones(tree).filter((a) => { if (a.atraccion.actividad) return false; /* REQ-11799: el bloque es de lugares */ const k = n.get(a.city.href) ?? 0; n.set(a.city.href, k + 1); return k < porCiudad; }).slice(0, max);
}

/** «Torre Eiffel, París»; «Castillo de Praga» ya dice su ciudad y va solo. */
// REQ-11759
export const etiquetaAtraccion = (a: AtraccionPagina, lang: string, ciudad: string) => {
  const nombre = atraccionNombre(a.atraccion, lang);
  return fold(nombre).includes(fold(ciudad)) ? nombre : `${nombre}, ${ciudad}`;
};
