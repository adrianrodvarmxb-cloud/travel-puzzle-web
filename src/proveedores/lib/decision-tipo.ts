/**
 * Puro · REQ-11594 (regla REQ-10698: «si no encaja se notifica a PO por mail y WA para definicion»; PO 18-12-2026: «si
 * haboia toma de descion con botoens ya provenchando todas la bonadesde API»). Cada tipo nuevo de un proveedor sale como
 * decisión: lista de WhatsApp con hasta 9 categorías de su mapeo (primero las del mismo tipo del proveedor) + «Nueva
 * categoría». El comando vuelve por el puente de Mila (zoefel-mila REQ-106) a /api/proveedores/borradores/aprobar.
 */
import type { TipoNuevo } from "@/taxonomy/lib/tipo-nuevo";
import type { DepsAvisoTipoNuevo } from "@/taxonomy/aviso-tipo-nuevo";

export interface CategoriaMapeo { id: string; nombre: string }
export interface OpcionTipo { titulo: string; comando: string }
export interface DecisionTipo { clave: string; categoriaId: number | null }

const MAX_SUGERENCIAS = 9;
const MAX_COMANDO = 190;
const NOMBRES: Record<string, string> = { tangol: "Tangol", extime: "Extime Travel", bigbus: "Big Bus Tours" };
const corta = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);
const plural = (n: number, uno: string, varios: string) => (n === 1 ? uno : varios);
/** La red de seguridad del mapeo (p. ej. «Tangol, código sin mapear») nunca es una sugerencia. */
const esRed = (c: CategoriaMapeo) => /sin mapear/i.test(c.nombre);

// REQ-11594
export function sugerencias(clave: string, categorias: readonly CategoriaMapeo[], codigos: Readonly<Record<string, number | string>> = {}): CategoriaMapeo[] {
  const tipo = clave.split("|")[0];
  const mismas = new Set(Object.entries(codigos).filter(([k]) => k.split("|")[0] === tipo).map(([, id]) => String(id)));
  const validas = categorias.filter((c) => !esRed(c));
  return [...validas.filter((c) => mismas.has(c.id)), ...validas.filter((c) => !mismas.has(c.id))].slice(0, MAX_SUGERENCIAS);
}

// REQ-11594
export function opcionesTipo(t: TipoNuevo, categorias: readonly CategoriaMapeo[], codigos?: Readonly<Record<string, number | string>>): OpcionTipo[] {
  const o = sugerencias(t.clave, categorias, codigos).map((c) => ({ titulo: corta(c.nombre, 24), comando: `tipo ${t.proveedor} ${c.id} ${t.clave}` }));
  return [...o, { titulo: "Nueva categoría", comando: `tipo ${t.proveedor} nueva ${t.clave}` }].filter((x) => x.comando.length <= MAX_COMANDO);
}

// REQ-11594
export const textoDecisionTipo = (t: TipoNuevo) =>
  `Tipo nuevo de ${NOMBRES[t.proveedor] ?? t.proveedor}: ${t.clave} · ${t.tours} ${plural(t.tours, "tour", "tours")}${t.ejemplos.length ? ` (p. ej. ${t.ejemplos[0]})` : ""}. ¿A qué categoría va?`;

// REQ-11594: «tipo <proveedor> <id|nueva> <clave>» (la clave al final: lleva espacios y «|»).
export function leerComandoTipo(texto: string): { proveedor: string; categoriaId: string | null; clave: string } | null {
  const m = /^tipo\s+([a-z0-9-]{1,30})\s+(\S{1,40})\s+(\S.{0,149})$/i.exec(String(texto ?? "").trim());
  if (!m) return null;
  return { proveedor: m[1].toLowerCase(), categoriaId: m[2].toLowerCase() === "nueva" ? null : m[2], clave: m[3].trim() };
}

// REQ-11594: la tabla de códigos del proveedor con las decisiones del PO encima. «Nueva categoría» no mapea.
export function codigosConDecisiones(codigos: Readonly<Record<string, number>>, decisiones: readonly DecisionTipo[]): Record<string, number> {
  const out: Record<string, number> = { ...codigos };
  for (const d of decisiones) if (d.categoriaId != null && Number.isFinite(Number(d.categoriaId))) out[d.clave.trim().toUpperCase()] = Number(d.categoriaId);
  return out;
}

// REQ-11794 (PO 22-12-2026: «mira cuantas veces me has preguntado lo mismo»): lo ya preguntado queda en "TaxonomiaPar" sin
// categoría (nueva = 0). No pisa una decisión; al tocar el botón, el sitio la escribe encima.
export function sqlPreguntados(tipos: readonly TipoNuevo[], ahora: string): string {
  const q = (s: string) => `'${s.replace(/'/g, "''")}'`;
  return tipos.map((t) => `INSERT OR IGNORE INTO "TaxonomiaPar" ("proveedor","clave","categoriaId","nueva","decididoAt") VALUES (${q(t.proveedor)},${q(t.clave.toUpperCase())},NULL,0,${q(ahora)});\n`).join("");
}

// REQ-12225 (PO 23-12-2026): el tipo se clasifica con la taxonomía y los referentes; no se le pregunta (ni botones ni correo
// con pregunta). El correo queda como constancia.
export function sinPreguntar(d: DepsAvisoTipoNuevo): DepsAvisoTipoNuevo {
  const correo = d.correo;
  return {
    ...d, whatsapp: undefined, opciones: undefined,
    correo: correo && ((c) => correo({ ...c, texto: c.texto.replace(/^Qué hace falta:.*$/m, "No tienes que contestar: se clasifica con la taxonomía y los referentes.") })),
  };
}
