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
}
export type PolicySummary = { kind: "free"; hours: number } | { kind: "free"; days: number } | { kind: "partial" } | { kind: "none" };

export function policySummary(p: CancellationPolicy): PolicySummary {
  if (policyNote(p, "es")) return { kind: "partial" }; // REQ-11331: con nota, reembolso parcial según anticipación
  if (p.type === "standard") return { kind: "free", hours: 24 };
  if (p.type === "none") return { kind: "none" };
  const full = p.tiers.filter((t) => t.refundPct >= 100).map((t) => t.daysBefore);
  if (full.length) return { kind: "free", days: Math.min(...full) };
  return p.tiers.some((t) => t.refundPct > 0) ? { kind: "partial" } : { kind: "none" };
}

/** REQ-040: texto corto de la política (usa los textos de la ficha en el idioma del visitante). */
export function policyText(s: PolicySummary, c: { policyFreeHours: (h: number) => string; policyFreeDays: (d: number) => string; policyPartial: string; policyNone: string }): string {
  if (s.kind === "free") return "hours" in s ? c.policyFreeHours(s.hours) : c.policyFreeDays(s.days);
  return s.kind === "partial" ? c.policyPartial : c.policyNone;
}

/** REQ-11331: la nota de la política en el idioma del visitante (español → `note`; otro → `noteEn`, o `note` si falta); sin nota, null. */
// REQ-11331
export function policyNote(p: Pick<CancellationPolicy, "note" | "noteEn">, lang: string): string | null {
  const es = p.note?.trim();
  if (!es) return null;
  return lang === "es" ? es : (p.noteEn?.trim() || es);
}

/** REQ-11331: los renglones de la política en la ficha: con nota, la nota; si no, estándar, sin reembolso o los tramos (como antes). */
// REQ-11331
export function policyLines(p: CancellationPolicy, c: { cancelStandard: string; cancelNone: string; cancelTier: (d: number, p: number) => string }, lang: string): string[] {
  const note = policyNote(p, lang);
  if (note) return [note];
  return p.type === "standard" ? [c.cancelStandard] : p.type === "none" ? [c.cancelNone] : p.tiers.map((t) => c.cancelTier(t.daysBefore, t.refundPct));
}
