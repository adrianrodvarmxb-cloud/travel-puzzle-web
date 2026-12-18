// I/O · REQ-11593: ejecuta la decisión que Adri tocó en un botón de WhatsApp (zoefel-mila REQ-106). Recibe el repo por parámetro.
import { leerComandoDecision } from "./lib/decision-po";
import { abiertas, cerrar, type Pregunta } from "./lib/preguntas";

export interface DepsDecision {
  repo: { todos(): Promise<{ id: string; nombre: string; preguntas?: Pregunta[] }[]>; guardarPreguntas(id: string, preguntas: Pregunta[], ahora: string): Promise<void> };
  hoy: string;
}

const sin = (s: string) => s.trim().replace(/[.:;]$/, "");

// REQ-11593
export async function decidirPorWhatsApp(texto: string, deps: DepsDecision): Promise<{ ok: boolean; respuesta: string }> {
  const c = leerComandoDecision(texto);
  if (!c) return { ok: false, respuesta: "No reconocí esa decisión. Revísala en el panel de proveedores." };
  const p = (await deps.repo.todos()).find((x) => x.id === c.proveedorId);
  if (!p) return { ok: false, respuesta: "No encontré ese proveedor. Revísalo en el panel de proveedores." };
  if (c.tipo === "dejar") return { ok: true, respuesta: `Ok, las preguntas de ${p.nombre} siguen abiertas en la ficha.` };
  const antes = p.preguntas ?? [];
  const cerrables = abiertas(antes).filter((q) => c.ids.includes(q.id));
  if (!cerrables.length) return { ok: false, respuesta: `No encontré esas preguntas abiertas de ${p.nombre}; ya estaban cerradas o cambiaron.` };
  const despues = cerrables.reduce((l, q) => cerrar(l, q.id, deps.hoy), antes);
  await deps.repo.guardarPreguntas(p.id, despues, deps.hoy);
  const siguen = abiertas(despues);
  return { ok: true, respuesta: `Listo: cerré en la ficha de ${p.nombre}: ${cerrables.map((q) => sin(q.es)).join("; ")}.${siguen.length ? ` ${siguen.length === 1 ? "Sigue abierta" : "Siguen abiertas"}: ${siguen.map((q) => sin(q.es)).join("; ")}.` : ""}` };
}
