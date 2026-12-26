import { tramosReembolso } from "./tramos-reembolso"; // REQ-10915
import { granLujoConTabla, notaTabla } from "@/proveedores/lib/gran-lujo"; // REQ-12422
import { CANCELACION_TRAMOS_CORREGIDOS, POLITICA_POR_AGENCIA, EXCEPCION_POR_AGENCIA, NOTA_VER_POLITICA, NOTA_VER_POLITICA_TRAD, colchonHoras, verPolitica } from "@/proveedores/lib/cancelacion-respaldo"; // REQ-11465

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
  /** REQ-12422: la nota ya traducida (gana sobre `note`/`noteEn`). */
  notaPorIdioma?: Readonly<Record<string, string>>;
  /** REQ-12393: excepción del acuerdo, por idioma, que va junto a los tramos. */
  excepcion?: Readonly<Record<string, string>>;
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
export function policyNote(p: Pick<CancellationPolicy, "note" | "noteEn" | "notaPorIdioma">, lang: string): string | null {
  if (p.notaPorIdioma) return p.notaPorIdioma[lang] ?? p.notaPorIdioma.en; // REQ-12422
  const es = p.note?.trim();
  if (!es) return null;
  if (lang === "es") return es;
  return (es === NOTA_VER_POLITICA.note && NOTA_VER_POLITICA_TRAD[lang]) || p.noteEn?.trim() || es; // REQ-12349
}

/** REQ-12393: la excepción en el idioma del visitante (inglés si falta); sin excepción, nada. */
export const excepcionLinea = (e: CancellationPolicy["excepcion"], lang: string): string[] => (e ? [e[lang] ?? e.en] : []);

/** REQ-11331: los renglones de la política en la ficha: con nota, la nota; si no, estándar, sin reembolso o los tramos (como antes). */
// REQ-11331
export function policyLines(p: CancellationPolicy, c: { cancelStandard: string; cancelNone: string }, lang: string): string[] {
  const note = policyNote(p, lang);
  if (note) return p.notaPorIdioma ? note.split(/(?<=\.) /) : [note]; // REQ-12422: un plazo por renglón
  const lineas = p.type === "standard" ? [c.cancelStandard] : p.type === "none" ? [c.cancelNone] : tramosReembolso(p.tiers, lang).map((t) => t.linea);
  return [...lineas, ...excepcionLinea(p.excepcion, lang)];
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
  const excepcion = o.agencyId ? EXCEPCION_POR_AGENCIA[o.agencyId]?.texto : undefined; // REQ-12393
  if (granLujoConTabla(o.tripId)) { // REQ-12422: la misma tabla en ficha, voucher y Mila
    const notaPorIdioma = Object.fromEntries(["es", "en", "pt", "fr", "de", "it"].map((l) => [l, notaTabla(l)]));
    return { ...p, tiers: [], conditional: true, note: notaPorIdioma.es, noteEn: notaPorIdioma.en, notaPorIdioma };
  }
  return { ...p, tiers: shifted, ...(verPolitica(o.tripId) ? { conditional: true, ...NOTA_VER_POLITICA } /* REQ-11835 */ : excepcion ? { excepcion } : {}) };
}
