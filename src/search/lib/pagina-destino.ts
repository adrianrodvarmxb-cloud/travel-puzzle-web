/**
 * REQ-11759 (PO, 22-12-2026: «Sí, buscador e índice»): el buscador lleva a la página de la ciudad, del país o de la
 * atracción, como los referentes. Puro: recibe el árbol de destinos en español (nombres de atracción en es y en).
 */
import { atraccionNombre, atracciones, atraccionesPorNombre, type AtraccionPagina } from "@/destinations/lib/atracciones";
import type { CountryNode } from "@/destinations/lib/catalog";
import { fold } from "./normalize";

export const MAX_ATRACCIONES = 3;

const palabras = (s: string) => fold(s).split(/[^a-z0-9]+/).filter(Boolean);

/** Atracciones cuyo nombre trae todas las palabras escritas (la última puede ir a medias), primero la de más tours. */
// REQ-11759
export function sugerirAtracciones(tree: CountryNode[], q: string, max = MAX_ATRACCIONES): AtraccionPagina[] {
  const buscadas = palabras(q);
  if (!buscadas.length) return [];
  return atraccionesPorNombre(tree, (nombres) => nombres.some((n) => { const w = palabras(n); return buscadas.every((b) => w.some((x) => x.startsWith(b))); })).slice(0, max);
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
  return unica(atraccionesPorNombre(trees[0] ?? [], (nombres) => nombres.some((n) => fold(n).trim() === f)).map((a) => a.href));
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
