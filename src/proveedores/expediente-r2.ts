// I/O · REQ-11296: el almacén real de los expedientes: el bucket R2 PRIVADO que ya existe (binding RAW_ARCHIVE,
// travel-puzzle-raw), sin binding ni variable nuevos (el Worker está en el tope). Solo toca claves bajo
// `proveedores/expedientes/`: el archivo crudo (raw/, source/) sigue fuera de su alcance (REQ-747). Ninguna página ni
// API pública lo usa; solo deps.ts de proveedores (cron, correo entrante, borradores y las rutas admin protegidas).
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { PREFIJO_EXPEDIENTES } from "./lib/expediente";
import type { AlmacenTexto } from "./expediente";

/** Lo mínimo de un bucket R2 para texto. */
export interface R2TextoLike {
  get(key: string): Promise<{ text(): Promise<string> } | null>;
  put(key: string, body: string, opts: { httpMetadata: { contentType: string } }): Promise<unknown>;
}

const dentro = (clave: string) => {
  if (!clave.startsWith(PREFIJO_EXPEDIENTES) || clave.includes("..")) throw new Error(`clave fuera de ${PREFIJO_EXPEDIENTES}`);
  return clave;
};

/** REQ-11296: adapta un bucket a `AlmacenTexto`, limitado al prefijo de expedientes. */
export function almacenR2(bucket: R2TextoLike): AlmacenTexto {
  return {
    async leer(clave) { const o = await bucket.get(dentro(clave)); return o ? o.text() : null; },
    async escribir(clave, cuerpo) { await bucket.put(dentro(clave), cuerpo, { httpMetadata: { contentType: "text/markdown; charset=utf-8" } }); },
  };
}

/** REQ-11296: el almacén desde el contexto de Cloudflare, o `undefined` sin binding (local, pruebas). */
export function expedientesR2(): AlmacenTexto | undefined {
  try {
    const { env } = getCloudflareContext();
    const bucket = (env as unknown as { RAW_ARCHIVE?: R2TextoLike }).RAW_ARCHIVE;
    return bucket ? almacenR2(bucket) : undefined;
  } catch {
    return undefined;
  }
}
