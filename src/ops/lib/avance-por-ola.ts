/**
 * REQ-11157: desglose exacto por ola, sacado de `docs/requisitos.md`. Lógica pura: recibe las filas, las banderas
 * de `wrangler.jsonc` y las reglas de cierre y motivo del inventario del frente 5 (REQ-10742) por parámetro.
 * La ola sale de lo que dice cada fila («ola N»); no se adivina: una fila que no nombra ola no entra.
 */

export type FilaAvance = { id: string; tipo: string; estado: string; texto: string; responsable: string };
export type DepsAvance = {
  estaCerrado: (estado: string) => boolean;
  motivo: (estado: string, tipo: string) => string;
  banderas: Record<string, string>;
};
type Plan = "ficha" | "auditoria" | "otro";

/** REQ-11157: primer folio del plan de reservas de Tangol (#553), que el plan de la ficha única absorbe como ola 8. */
const PRIMER_FOLIO_PLAN = 10546;
const ORDEN_FICHA = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12", "13", "14", "15", "P"];
const NOMBRE_FICHA: Record<string, string> = {
  "0": "Orden de la casa", "1": "PR abiertos", "2": "Arreglos sin datos nuevos", "3": "Taxonomía", "4": "Geografía",
  "5": "Cercanía y transporte", "6": "Modelo común", "7": "Plantilla", "8": "Paso de reserva único",
  "9": "Moneda del visitante", "10": "Carrito", "11": "Mila en la ficha y recorrido de Mila",
  "12": "Opciones, adicionales y filtros", "13": "Cobro", "14": "Contenido y legal", "15": "Rendimiento",
  P: "Alta de proveedores",
};
const AUDITORIA = /frente #888|Auditor[ií]a (delta )?[45]-12-2026|Fase 2/i;

// REQ-11157
export function olasDeFila(f: FilaAvance): { plan: Plan; olas: string[] } | null {
  const todo = `${f.texto} ${f.estado}`;
  const olas = [...new Set([...todo.matchAll(/\bola (\d{1,2}[a-c]?|P)\b/gi)].map((m) => m[1].toUpperCase().replace(/^(\d+)([A-C])$/, (_, n, l) => n + l.toLowerCase())))];
  if (olas.length === 0) return null;
  const n = Number(/REQ-(\d+)/.exec(f.id)?.[1] ?? 0);
  const plan: Plan = AUDITORIA.test(todo) ? "auditoria" : n >= PRIMER_FOLIO_PLAN ? "ficha" : "otro";
  return { plan, olas };
}

// REQ-11157
export function banderasDeFila(f: FilaAvance, banderas: Record<string, string>): string[] {
  const nombres = [...new Set([...f.texto.matchAll(/`([A-Z][A-Z0-9_]+_(?:ENABLED|ON|MODO))`/g)].map((m) => m[1]))];
  return nombres.map((b) => `\`${b}\`=${b in banderas ? banderas[b] || "vacía" : "no está en wrangler.jsonc"}`);
}

// REQ-11157
export function queFalta(estado: string): string {
  const notas = estado.split(/\s·\s*Qué falta \(inventario[^)]*\):\s*/);
  if (notas.length > 1) return notas[notas.length - 1].trim();
  return /^(PENDIENTE|EN CURSO)\s*$/i.test(estado.trim()) ? `${estado.trim()} (el estado no dice qué falta)` : estado.trim();
}

const celda = (s: string, max = 240) => {
  const t = s.replace(/\|/g, "/").replace(/\s+/g, " ").trim();
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
};

function seccion(titulo: string, orden: string[], nombres: Record<string, string>, grupo: Map<string, FilaAvance[]>, deps: DepsAvance): string[] {
  const out = ["", `## ${titulo}`];
  const claves = [...grupo.keys()].sort((a, b) => {
    const ia = orden.indexOf(a), ib = orden.indexOf(b);
    return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib) || a.localeCompare(b, "es", { numeric: true });
  });
  for (const k of claves) {
    const fs = grupo.get(k) ?? [];
    const abiertas = fs.filter((f) => !deps.estaCerrado(f.estado));
    out.push("", `### Ola ${k}${nombres[k] ? ` · ${nombres[k]}` : ""} · ${abiertas.length} abiertas de ${fs.length}`);
    if (abiertas.length === 0) { out.push("", "Sin folios abiertos."); continue; }
    out.push("", "| Folio | Estado | Bandera | Qué falta | Quién la bloquea |", "|---|---|---|---|---|");
    for (const f of abiertas) {
      const nota = queFalta(f.estado);
      const qf = nota === f.estado.trim() ? "ver «Estado»" : nota;
      out.push(`| ${f.id} | ${celda(f.estado.split(/\s·\s*Qué falta \(inventario/)[0], 140)} | ${banderasDeFila(f, deps.banderas).join(", ") || "—"} | ${celda(qf)} | ${celda(deps.motivo(f.estado, f.tipo), 60)} · ${celda(f.responsable || "—", 40)} |`);
    }
  }
  return out;
}

// REQ-11157
export function armarAvance(filas: FilaAvance[], deps: DepsAvance, fecha: string): string {
  const grupos: Record<Plan, Map<string, FilaAvance[]>> = { ficha: new Map(), auditoria: new Map(), otro: new Map() };
  for (const f of filas) {
    const r = olasDeFila(f);
    if (!r) continue;
    for (const o of r.olas) grupos[r.plan].set(o, [...(grupos[r.plan].get(o) ?? []), f]);
  }
  const md = [
    "# Avance por ola (REQ-11157)", "",
    `Generado el ${fecha} por \`npx tsx src/scripts/avance-por-ola.ts\` desde \`docs/requisitos.md\` y \`wrangler.jsonc\`. No se edita a mano.`,
    "La ola sale de lo que dice cada fila («ola N»): una fila que no nombra ola no aparece aquí, y una que nombra dos aparece en ambas. «Quién la bloquea» es el motivo del inventario del frente 5 (REQ-10742) más el responsable de la fila. Solo se listan los folios abiertos; el encabezado de cada ola cuenta abiertos y total.",
    ...seccion("Plan de la ficha única (`docs/plan-ficha-unica-2026-11.md` §7)", ORDEN_FICHA, NOMBRE_FICHA, grupos.ficha, deps),
    ...seccion("Auditoría del 4-12-2026, fase 2 (frente #888)", [], {}, grupos.auditoria, deps),
    "", "## Otros planes",
    "", `Folios anteriores a REQ-${PRIMER_FOLIO_PLAN} que dicen «ola N» de otro plan (Tangol, taxonomía, ola 3 de precio por fecha): ${[...grupos.otro.values()].flat().filter((f, i, a) => a.indexOf(f) === i).length}. No se reparten en las olas de la ficha única para no mezclar planes.`,
  ];
  return md.join("\n") + "\n";
}
