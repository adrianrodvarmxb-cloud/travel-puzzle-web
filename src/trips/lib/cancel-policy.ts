import { CANCELACION_TRAMOS_CORREGIDOS, POLITICA_POR_AGENCIA, colchonHoras, verPolitica } from "@/proveedores/lib/cancelacion-respaldo"; // REQ-11465

/**
 * REQ-040: resumen de la política de cancelación de una ficha, para mostrarla antes de reservar
 * (junto al precio y en la aceptación del formulario), como Civitatis y GetYourGuide. Puro.
 */
export interface CancellationPolicy {
  type: "standard" | "custom" | "none"; tiers: { daysBefore: number; refundPct: number }[];
  /**
   * REQ-11331: nota del proveedor cuando la política no cabe en tramos sin inventar porcentajes (p. ej. «hoteles según la
   * política de cada hotel»). Opcional: sin ella, todo sigue igual. `note` en español; `noteEn` para los demás idiomas.
   */
  note?: string; noteEn?: string;
  /** REQ-11465: el «sin cargo» depende de lo que incluya la reserva (vuelos, entradas, caso por caso): «Ver política». */
  conditional?: boolean;
}
export type PolicySummary = { kind: "free"; hours: number } | { kind: "free"; days: number } | { kind: "partial" } | { kind: "none" } | { kind: "see" };

export function policySummary(p: CancellationPolicy): PolicySummary {
  if (p.conditional) return { kind: "see" }; // REQ-11465
  // REQ-11465 (antes REQ-11331 daba «Reembolso parcial»): con nota del proveedor la política no cabe en tramos → «Ver política».
  if (policyNote(p, "es")) return { kind: "see" };
  if (p.type === "standard") return { kind: "free", hours: 24 };
  if (p.type === "none") return { kind: "none" };
  const full = p.tiers.filter((t) => t.refundPct >= 100).map((t) => t.daysBefore);
  if (full.length) return { kind: "free", days: Math.min(...full) };
  return p.tiers.some((t) => t.refundPct > 0) ? { kind: "partial" } : { kind: "none" };
}

/** REQ-040: texto corto de la política (usa los textos de la ficha en el idioma del visitante). */
export function policyText(s: PolicySummary, c: { policyFreeHours: (h: number) => string; policyFreeDays: (d: number) => string; policyPartial: string; policyNone: string; policySee?: string }): string {
  if (s.kind === "free") return "hours" in s ? c.policyFreeHours(s.hours) : c.policyFreeDays(s.days);
  if (s.kind === "see") return c.policySee ?? c.policyPartial; // REQ-11465
  return s.kind === "partial" ? c.policyPartial : c.policyNone;
}

/** REQ-11331: la nota de la política en el idioma del visitante (español → `note`; otro → `noteEn`, o `note` si falta); sin nota, null. */
// REQ-11331
export function policyNote(p: Pick<CancellationPolicy, "note" | "noteEn">, lang: string): string | null {
  const es = p.note?.trim();
  if (!es) return null;
  return lang === "es" ? es : (p.noteEn?.trim() || es);
}

/** REQ-10915: el renglón de un tramo; el que no devuelve nada se dice con palabras («Después, sin reembolso.»), no «Hasta 0 días antes: 0%». */
// REQ-10915
export function tierLine(t: { daysBefore: number; refundPct: number }, c: { cancelAfter: string; cancelTier: (d: number, p: number) => string }): string {
  return t.refundPct > 0 ? c.cancelTier(t.daysBefore, t.refundPct) : c.cancelAfter;
}

/** REQ-11331: los renglones de la política en la ficha: con nota, la nota; si no, estándar, sin reembolso o los tramos (como antes). */
// REQ-11331
export function policyLines(p: CancellationPolicy, c: { cancelStandard: string; cancelNone: string; cancelAfter: string; cancelTier: (d: number, p: number) => string }, lang: string): string[] {
  const note = policyNote(p, lang);
  if (note) return [note];
  return p.type === "standard" ? [c.cancelStandard] : p.type === "none" ? [c.cancelNone] : p.tiers.map((t) => tierLine(t, c));
}

/**
 * REQ-11465: la política del import ajustada a lo que respalda el acuerdo del proveedor (`cancelacion-respaldo.ts`):
 * tramos corregidos, colchón del acuerdo (cada tramo cierra antes para el cliente) y «Ver política» donde el sin cargo
 * depende de la reserva. Puro.
 */
// REQ-11465
export function politicaConRespaldo(p: CancellationPolicy, o: { tripId: string; agencyId: string | null | undefined }): CancellationPolicy {
  const porAgencia = o.agencyId ? POLITICA_POR_AGENCIA[o.agencyId] : undefined;
  if (porAgencia) p = { ...p, type: porAgencia.type, tiers: [] }; // REQ-11465 (Big Bus: 24 h)
  const fix = CANCELACION_TRAMOS_CORREGIDOS[o.tripId];
  const tiers = fix ? fix.tiers : p.tiers;
  const extraDays = Math.ceil(colchonHoras(o.agencyId) / 24);
  const shifted = extraDays > 0 ? tiers.map((t) => (t.daysBefore > 0 ? { ...t, daysBefore: t.daysBefore + extraDays } : t)) : tiers;
  return { ...p, tiers: shifted, ...(verPolitica(o.tripId) ? { conditional: true } : {}) };
}
