/**
 * REQ-11236: salud de la búsqueda de Mila. Meta como los buscadores de los referentes: responder en menos de 1 s; Mila
 * corta a los 2.5 s, así que pasar de 1.5 s ya es aviso. Lógica pura: la ruta /api/agente/salud y `salud-cuenta` hacen el I/O.
 */
export const BUSQUEDAS_SALUD = ["El Calafate", "Barcelona", "Pirámides de Egipto"] as const;
export const PROVEEDORES_SALUD = ["propios", "tangol", "freetour"] as const;
export const META_MS = 1000;
export const UMBRAL_AVISO_MS = 1500;

export interface PruebaSalud { q: string; ms: number; resultados: number; error?: string }

// REQ-11236
export function evaluarSaludAgente(status: number, pruebas: PruebaSalud[] | null): string | null {
  if (status === 404) return null; // ventana del agente apagada: nada que vigilar
  if (status !== 200 || !pruebas?.length) return `la búsqueda de Mila no responde (HTTP ${status || "sin respuesta"})`;
  const fallas = pruebas.filter((p) => p.error);
  if (fallas.length) return `la búsqueda de Mila falla en ${fallas.map((p) => `«${p.q}» (${p.error})`).join(", ")}`;
  const lentas = pruebas.filter((p) => p.ms > UMBRAL_AVISO_MS);
  if (lentas.length) return `la búsqueda de Mila tarda ${lentas.map((p) => `${p.ms} ms en «${p.q}»`).join(", ")} (aviso arriba de ${UMBRAL_AVISO_MS} ms; Mila corta a los 2,500 ms)`;
  const vacias = pruebas.filter((p) => p.resultados === 0);
  if (vacias.length === pruebas.length) return "la búsqueda de Mila no encuentra nada en ninguna búsqueda de control (¿catálogo vacío?)";
  return null;
}
