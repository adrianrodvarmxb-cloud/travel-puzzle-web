// Puro · REQ-11702 (ola 1 de REQ-11688, gate docs/gates-descripciones-resenas-2026-12-20.md): de dónde salen las reseñas
// de cada proveedor y con qué permiso. Sin permiso escrito (null), esa fuente no se lee ni se usa.
// Decisión 3 del PO (20-12-2026): nada de Google, Tripadvisor ni otras plataformas por ahora.
// OCP: cuando un proveedor autorice por escrito (expediente), se cambia su `permiso` aquí, con fecha y fuente.

export type FuenteDeResenas = "api" | "sitio-y-facebook";
export interface FuenteResenas { proveedorId: string; fuente: FuenteDeResenas; permiso: string | null }

const sinPermiso = (proveedorId: string): FuenteResenas => ({ proveedorId, fuente: "sitio-y-facebook", permiso: null });

export const FUENTES_RESENAS: readonly FuenteResenas[] = [
  { proveedorId: "freetour", fuente: "api", permiso: "docs/freetour/autorizaciones.md: soporte FREETOUR, 7-12-2026 (reseñas en páginas indexables, REQ-11197)" },
  // Decisión 2 del PO (20-12-2026): Mila lo pide dentro del seguimiento de cada proveedor.
  { proveedorId: "tangol", fuente: "sitio-y-facebook", permiso: null },
  sinPermiso("destino-colombia"),
  sinPermiso("exotic-escapes"),
  sinPermiso("extime-travel"),
  sinPermiso("fantastica-china"),
  sinPermiso("inca-world-peru"),
  sinPermiso("turismo-asiatico"),
  sinPermiso("big-bus-tours"),
  sinPermiso("jordan-experience"),
];

// REQ-11702
export function fuenteResenas(proveedorId: string): FuenteResenas | null {
  return FUENTES_RESENAS.find((f) => f.proveedorId === proveedorId) ?? null;
}

// REQ-11702: solo con permiso escrito.
export function puedeUsarResenas(proveedorId: string): boolean {
  return !!fuenteResenas(proveedorId)?.permiso;
}
