/**
 * REQ-10641 · Accesibilidad de la ficha única en la prueba de humo (WCAG 2.1 AA con axe-core, a 390 y 1366 px). Puro.
 * El humo inyecta axe en cada ficha que respondió 200 y pasa aquí las violaciones; esto decide qué tumba el humo.
 * - Tumban el humo las violaciones «critical» y «serious» (controles sin nombre, estructura que el lector no entiende…).
 * - `A11Y_EN_AVISO`: reglas que hoy fallan en producción y cuyo arreglo cambia lo que se ve (contraste de colores):
 *   se listan como aviso, con su folio, hasta que el PO dé el OK visual del arreglo; entonces se quitan de aquí.
 */

/** Etiquetas de axe para WCAG 2.1 nivel A y AA. */
// REQ-10641
export const A11Y_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] as const;

/** Reglas que se reportan sin tumbar el humo (regla → por qué y qué folio la cierra). */
// REQ-10641
export const A11Y_EN_AVISO: Readonly<Record<string, string>> = {
  "color-contrast": "contraste bajo en el botón azul y el menú (REQ-10641, arreglo visible: espera OK visual del PO)",
};

export interface AxeViolation {
  id: string;
  impact?: string | null;
  help?: string;
  nodes: { target: unknown[] }[];
}

export interface A11yVerdict { failures: string[]; warnings: string[] }

const BLOQUEAN = new Set(["critical", "serious"]);

/** Separa las violaciones de una carga en fallas (tumban el humo) y avisos. */
// REQ-10641
export function a11yVerdict(path: string, viewport: number, violations: readonly AxeViolation[]): A11yVerdict {
  const failures: string[] = [];
  const warnings: string[] = [];
  for (const v of violations) {
    if (!BLOQUEAN.has(String(v.impact ?? ""))) continue;
    const where = v.nodes.slice(0, 3).map((n) => n.target.map(String).join(" ")).join(" | ");
    const line = `accesibilidad @${viewport} ${path}: ${v.id} (${v.impact}, ${v.nodes.length}) ${where}`;
    if (v.id in A11Y_EN_AVISO) warnings.push(`${line} · aviso: ${A11Y_EN_AVISO[v.id]}`);
    else failures.push(line);
  }
  return { failures, warnings };
}
