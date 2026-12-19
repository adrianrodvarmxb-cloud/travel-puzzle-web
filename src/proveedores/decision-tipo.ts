// I/O · REQ-11594: guarda la categoría que Adri tocó en WhatsApp para un tipo nuevo (tabla "TaxonomiaPar", migración 0051)
// y le contesta en una línea. Recibe la base y el mapeo por parámetro.
import { leerComandoTipo, type CategoriaMapeo } from "./lib/decision-tipo";
import { AGENCY_MAPPINGS, DEFAULT_MAPPINGS } from "@/taxonomy/data";

/** REQ-11594: categorías del mapeo del proveedor (id y nombre en español), o null si no tiene mapeo. */
export function categoriasDeMapeo(proveedor: string): CategoriaMapeo[] | null {
  const m = DEFAULT_MAPPINGS[proveedor] ?? AGENCY_MAPPINGS[proveedor];
  return m ? m.categorias.map((c) => ({ id: String(c.id), nombre: c.nombre_es })) : null;
}

export interface DepsDecisionTipo {
  db: { run(sql: string, ...p: unknown[]): Promise<void> };
  /** Categorías del mapeo del proveedor (null si el proveedor no tiene mapeo). */
  categorias(proveedor: string): readonly CategoriaMapeo[] | null;
  ahora: string;
}

// REQ-11594
export async function decidirTipoPorWhatsApp(texto: string, deps: DepsDecisionTipo): Promise<{ ok: boolean; respuesta: string }> {
  const c = leerComandoTipo(texto);
  if (!c) return { ok: false, respuesta: "No reconocí esa decisión. Revísala en el panel." };
  const cats = deps.categorias(c.proveedor);
  if (!cats) return { ok: false, respuesta: `No encontré el mapeo de ${c.proveedor}; no guardé nada.` };
  const cat = c.categoriaId == null ? null : cats.find((x) => x.id === c.categoriaId);
  if (c.categoriaId != null && !cat) return { ok: false, respuesta: `Esa categoría ya no está en el mapeo de ${c.proveedor}; no guardé nada.` };
  await deps.db.run(
    `INSERT INTO "TaxonomiaPar" ("proveedor","clave","categoriaId","nueva","decididoAt") VALUES (?,?,?,?,?)
     ON CONFLICT("proveedor","clave") DO UPDATE SET "categoriaId"=excluded."categoriaId","nueva"=excluded."nueva","decididoAt"=excluded."decididoAt"`,
    c.proveedor, c.clave.toUpperCase(), cat?.id ?? null, cat ? 0 : 1, deps.ahora);
  return cat
    ? { ok: true, respuesta: `Listo: ${c.clave} va a «${cat.nombre}». Se aplica a sus tours en la siguiente corrida diaria del catálogo.` }
    : { ok: true, respuesta: `Anotado: ${c.clave} necesita categoría nueva. Sus tours siguen publicados en la red de seguridad hasta que se dé de alta en el diccionario.` };
}
