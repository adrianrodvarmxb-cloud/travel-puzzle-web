/**
 * REQ-10598 (decisión 20 de la ficha única; extensión a todos los proveedores, regla REQ-10709): temporada de un viaje de
 * agencia (`Trip`: Big Bus, Extime, Fantástica China, Exotic, Inca World, Destino Colombia, Turismo Asiático y los que
 * se carguen) sacada del MISMO calendario que ya vende el sitio (`isOffered`: vigencia, días de salida, fechas cerradas).
 *
 * Decisión del PO (16-12-2026, tarjeta «¿Cómo mostramos la temporada…?», opción B «solo si es de temporada»): la fila
 * «Temporada» de Datos clave solo sale cuando el viaje opera unos meses; si opera los 12, no sale («Todo el año» no se
 * muestra). Como Viator y Civitatis («seasonal (May to October)», «Disponible de noviembre a marzo»).
 *
 * Ventana de 12 meses: desde el mes de `validFrom` si el viaje tiene vigencia (describe el año del tarifario, aunque ya
 * haya empezado), si no desde el mes de hoy (fechas cerradas de Extime, por ejemplo). Un mes cuenta si tiene al menos un
 * día que se ofrece (con precio o por confirmar). Sin hoy, sin disponibilidad o sin un solo mes → null: nada inventado.
 * Puro: sin red, sin base y sin reloj (hoy entra por parámetro, INC-001).
 */
import { isOffered, type DayAvailability } from "@/trips/lib/day-price";
import { seasonLabel } from "./season-label";
import type { FichaLang } from "./model";

const YM = /^(\d{4})-(0[1-9]|1[0-2])/;
const pad = (n: number) => String(n).padStart(2, "0");
const daysIn = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();

/** La disponibilidad guardada del viaje con la forma mínima que pide `isOffered`; si no la tiene, null. */
function asAvailability(raw: unknown): DayAvailability | null {
  let v = raw;
  if (typeof v === "string") { try { v = JSON.parse(v); } catch { return null; } }
  if (!v || typeof v !== "object") return null;
  const a = v as Partial<DayAvailability>;
  return {
    ...a,
    weekdays: Array.isArray(a.weekdays) ? a.weekdays : [],
    closedDates: Array.isArray(a.closedDates) ? a.closedDates : [],
    seasons: Array.isArray(a.seasons) ? a.seasons : [],
  };
}

/** Meses del año (1–12, en orden) en que el viaje tiene al menos un día a la venta dentro de la ventana de 12 meses. */
// REQ-10598
export function tripOperatingMonths(availability: unknown, today: string | null | undefined): number[] {
  const av = asAvailability(availability);
  const start = YM.exec(av?.validFrom ?? "") ?? YM.exec(today ?? "");
  if (!av || !start) return [];
  let y = Number(start[1]);
  let m = Number(start[2]);
  const months = new Set<number>();
  for (let i = 0; i < 12; i++) {
    for (let d = 1; d <= daysIn(y, m); d++) {
      if (isOffered(`${y}-${pad(m)}-${pad(d)}`, av)) { months.add(m); break; }
    }
    m += 1;
    if (m > 12) { m = 1; y += 1; }
  }
  return [...months].sort((a, b) => a - b);
}

/**
 * Texto de la fila «Temporada» solo si es de temporada (opción B): 12 meses o ninguno → null. Sirve para cualquier
 * proveedor que dé sus meses de operación (Tangol los trae en `seasonMonths`).
 */
// REQ-10598
export function seasonalOnlyLabel(months: readonly number[] | null | undefined, lang: FichaLang): string | null {
  const m = [...new Set((months ?? []).filter((x) => Number.isInteger(x) && x >= 1 && x <= 12))];
  return m.length === 0 || m.length === 12 ? null : seasonLabel(m, lang);
}

/** Temporada de un viaje de agencia para Datos clave (null = la fila no sale). */
// REQ-10598
export function tripSeason(availability: unknown, today: string | null | undefined, lang: FichaLang): string | null {
  return seasonalOnlyLabel(tripOperatingMonths(availability, today), lang);
}
