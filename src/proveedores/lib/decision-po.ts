// Puro · REQ-11593 (PO 18-12-2026: «quedamos que los mensajes era de notificacion y si haboia toma de descion con botoens»;
// acuerdo del 17-12-2026, agente-convenios/ejemplo-aviso-proveedores.md). Opciones de los avisos al PO que piden decidir y
// los comandos que vuelven del botón (zoefel-mila REQ-106 los reenvía a /api/proveedores/borradores/aprobar).
import type { Pregunta } from "./preguntas";

/** Límite del comando en el puente de Mila (id de fila de lista: 200 con el prefijo «po:»). */
export const MAX_COMANDO = 190;

export interface OpcionPO { titulo: string; comando: string }
export type ComandoDecision = { tipo: "cerrar"; proveedorId: string; ids: string[] } | { tipo: "dejar"; proveedorId: string };

// REQ-11593
export function leerComandoDecision(texto: string): ComandoDecision | null {
  const t = String(texto ?? "").trim();
  const c = /^cerrar\s+(\S{1,80})\s+(\S{1,180})$/i.exec(t);
  if (c) return { tipo: "cerrar", proveedorId: c[1], ids: c[2].split(",").filter(Boolean) };
  const d = /^dejar\s+(\S{1,80})$/i.exec(t);
  return d ? { tipo: "dejar", proveedorId: d[1] } : null;
}

// REQ-11593: botones del aviso «<Proveedor> respondió». «Ver estado» usa el comando que ya existe (REQ-11289).
export function opcionesRespuesta(d: { proveedorId: string; proveedor: string; contestadas: readonly Pregunta[] }): OpcionPO[] {
  const out: OpcionPO[] = [];
  const cerrar = `cerrar ${d.proveedorId} ${d.contestadas.map((p) => p.id).join(",")}`;
  if (d.contestadas.length && cerrar.length <= MAX_COMANDO)
    out.push({ titulo: "Cerrar en la ficha", comando: cerrar }, { titulo: "Dejarlas abiertas", comando: `dejar ${d.proveedorId}` });
  else out.push({ titulo: "Dejarlo así", comando: `dejar ${d.proveedorId}` }); // REQ-11839
  const estado = `estado ${d.proveedor}`;
  if (estado.length <= 66) out.push({ titulo: "Ver estado", comando: estado }); // «estado» + 60 (REQ-11289)
  return out;
}
