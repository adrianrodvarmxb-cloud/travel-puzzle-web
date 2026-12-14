/**
 * REQ-10641 · Accesibilidad de la ficha única en la prueba de humo (WCAG 2.1 AA con axe-core, a 390 y 1366 px). Puro.
 * El humo inyecta axe en cada ficha que respondió 200 y pasa aquí las violaciones; esto decide qué tumba el humo.
 * - Tumban el humo las violaciones «critical» y «serious» (controles sin nombre, estructura que el lector no entiende…).
 * - `CONTRASTES_EN_AVISO`: los pares de contraste que hoy fallan en producción y cuyo arreglo cambia lo que se ve se listan
 *   como aviso hasta que el PO dé el OK visual del arreglo; entonces se quitan de aquí.
 */

/** Etiquetas de axe para WCAG 2.1 nivel A y AA. */
// REQ-10641
export const A11Y_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] as const;

/**
 * Contrastes conocidos que hoy fallan en producción (medidos el 11-12-2026 en 28 fichas, 390 y 1366): solo ESTOS pares
 * (texto sobre fondo) quedan en aviso. Cualquier otro contraste bajo tumba el humo, para que no entren regresiones nuevas.
 * Se quitan de aquí cuando el PO dé el OK visual de su arreglo.
 */
// REQ-10641
// Arreglados en el PR del frente #1232 (13-12-2026): botón azul (#ffffff on #008dff, 3.35:1), menú superior
// (#d3e0fb on #2563eb, 3.89:1), días cerrados del calendario (#424c69 on #161f3a, 1.91:1) y naranja (#ffffff on #ff6b3d).
export const CONTRASTES_EN_AVISO: Readonly<Record<string, string>> = {};

export interface AxeNode { target: unknown[]; any?: { data?: { fgColor?: string; bgColor?: string } | null }[] }

export interface AxeViolation {
  id: string;
  impact?: string | null;
  help?: string;
  nodes: AxeNode[];
}

export interface A11yVerdict { failures: string[]; warnings: string[] }

const BLOQUEAN = new Set(["critical", "serious"]);

/** Par «texto on fondo» de un nodo de contraste, en minúsculas; null si axe no lo trae. */
const pairOf = (n: AxeNode): string | null => {
  const d = n.any?.find((c) => c?.data?.fgColor && c.data.bgColor)?.data;
  return d ? `${String(d.fgColor).toLowerCase()} on ${String(d.bgColor).toLowerCase()}` : null;
};

const line = (path: string, viewport: number, v: AxeViolation, nodes: AxeNode[]) =>
  `accesibilidad @${viewport} ${path}: ${v.id} (${v.impact}, ${nodes.length}) ${nodes.slice(0, 3).map((n) => n.target.map(String).join(" ")).join(" | ")}`;

/** Separa las violaciones de una carga en fallas (tumban el humo) y avisos (solo los contrastes conocidos). */
// REQ-10641
export function a11yVerdict(
  path: string,
  viewport: number,
  violations: readonly AxeViolation[],
  enAviso: Readonly<Record<string, string>> = CONTRASTES_EN_AVISO,
): A11yVerdict {
  const failures: string[] = [];
  const warnings: string[] = [];
  for (const v of violations) {
    if (!BLOQUEAN.has(String(v.impact ?? ""))) continue;
    if (v.id !== "color-contrast") { failures.push(line(path, viewport, v, v.nodes)); continue; }
    const known = v.nodes.filter((n) => { const p = pairOf(n); return p !== null && p in enAviso; });
    const unknown = v.nodes.filter((n) => !known.includes(n));
    if (unknown.length) failures.push(line(path, viewport, v, unknown));
    if (known.length) {
      const why = [...new Set(known.map((n) => enAviso[pairOf(n)!]))].join("; ");
      warnings.push(`${line(path, viewport, v, known)} · aviso (espera OK visual del PO): ${why}`);
    }
  }
  return { failures, warnings };
}
