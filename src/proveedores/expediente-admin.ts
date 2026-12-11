// I/O · REQ-11296: la lógica de las dos rutas admin de sincronía con el Proyecto (la tarea diaria «Expedientes de
// proveedor al día», docs/runbook/expedientes-mila.md). Las rutas solo autentican y arman dependencias.
import { slugValido } from "./lib/expediente";
import type { Expedientes } from "./expediente";

export type Respuesta = { status: number; json: Record<string, unknown> };

/** Tope del .md que se sube (los expedientes más largos rondan 60 KB). */
export const MAX_EXPEDIENTE = 512 * 1024;

// REQ-11296: PUT /api/admin/proveedores/[slug]/expediente: sube el .md vigente a R2.
export async function subirExpediente(slug: string, md: string, expedientes: Pick<Expedientes, "subir"> | undefined): Promise<Respuesta> {
  if (!expedientes) return { status: 503, json: { error: "Sin almacén de expedientes (R2) en este entorno" } };
  if (!slugValido(slug)) return { status: 400, json: { error: "slug inválido" } };
  if (!md || md.length > MAX_EXPEDIENTE) return { status: 400, json: { error: `expediente vacío o mayor de ${MAX_EXPEDIENTE} bytes` } };
  try {
    await expedientes.subir(slug, md);
    return { status: 200, json: { ok: true, slug, bytes: new TextEncoder().encode(md).byteLength } };
  } catch (e) {
    const m = (e as Error).message;
    return /slug|expediente/.test(m) ? { status: 400, json: { error: m } } : { status: 502, json: { error: `R2: ${m}` } };
  }
}

// REQ-11296: GET /api/admin/proveedores/[slug]/bitacora?desde=…: entradas nuevas para pasarlas al expediente del Proyecto.
export async function bitacoraDesde(slug: string, desde: string | null, expedientes: Pick<Expedientes, "bitacora"> | undefined): Promise<Respuesta> {
  if (!expedientes) return { status: 503, json: { error: "Sin almacén de expedientes (R2) en este entorno" } };
  if (!slugValido(slug)) return { status: 400, json: { error: "slug inválido" } };
  if (desde && !Number.isFinite(Date.parse(desde))) return { status: 400, json: { error: "desde debe ser una fecha ISO" } };
  const entradas = await expedientes.bitacora(slug, desde ?? undefined);
  return { status: 200, json: { ok: true, slug, desde: desde ?? null, entradas } };
}
