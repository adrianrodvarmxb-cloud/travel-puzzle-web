/**
 * I/O · REQ-12504: bucket privado propio de los viajeros (DOCS_VIAJEROS). No comparte el del archivo crudo (REQ-747).
 * shortcut: el bucket y su binding se crean en el PR que encienda DOCUMENTOS_ON; sin él la ruta responde 503.
 */
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { createDocumentos, type Bucket } from "./repo";

export function documentosDeps() {
  try {
    const b = (getCloudflareContext().env as unknown as { DOCS_VIAJEROS?: Bucket }).DOCS_VIAJEROS;
    return b ? createDocumentos(b) : null;
  } catch {
    return null;
  }
}
