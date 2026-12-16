/**
 * REQ-11432 (cita REQ-10598, decisión 20 de la ficha única): temporada, popularidad y denominación original de la
 * categoría desde el detalle de Tangol. Valores reales (corrida de solo lectura 49181158841, 13-12-2026, 357 tours):
 *   ListMonths   ["07-2026","08-2026","09-2026"]  → meses «MM-AAAA»; 296 de 357 traen los 12 (todo el año).
 *   Popularity   número 0–52; 331 de 357 en 0. Escala sin documentar: solo ordena por dentro (REQ-10903).
 *   TypeDesc     «Excursiones», «Traslados», «Paquetes Turisticos»…  SubTypeDesc «Clásicas», «Aventura»…
 * Nada se inventa: lo que no tiene la forma esperada se queda en null. Pura.
 */

/** «07-2026» o «2026-07» → 7; cualquier otra forma → null. */
const mesDe = (raw: unknown): number | null => {
  const s = String(raw ?? "").trim();
  const mmAaaa = /^(\d{1,2})-\d{4}$/.exec(s);
  const aaaaMm = /^\d{4}-(\d{1,2})$/.exec(s);
  const mm = Number((mmAaaa ?? aaaaMm)?.[1]);
  return Number.isInteger(mm) && mm >= 1 && mm <= 12 ? mm : null;
};

/** Meses del año (1–12, sin repetir, en orden) de `ListMonths`; null si no trae ninguno reconocible. */
// REQ-11432
export function seasonMonths(list: unknown): number[] | null {
  if (!Array.isArray(list)) return null;
  const meses = [...new Set(list.map(mesDe).filter((m): m is number => m !== null))].sort((a, b) => a - b);
  return meses.length ? meses : null;
}

/** Popularity: entero ≥ 0; lo demás (texto, negativo, NaN) → null. */
// REQ-11435
export function providerPopularity(raw: unknown): number | null {
  return typeof raw === "number" && Number.isFinite(raw) && raw >= 0 ? Math.trunc(raw) : null;
}

/** TypeDesc / SubTypeDesc tal cual (sin espacios de más); vacío → null. */
// REQ-11435
export function providerCategoryText(raw: unknown): string | null {
  return typeof raw === "string" ? raw.replace(/\s+/g, " ").trim() || null : null;
}
