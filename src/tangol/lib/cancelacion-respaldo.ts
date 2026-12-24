/**
 * REQ-11835 · La cancelación de Tangol según su acuerdo firmado (v4.1, cl. 5.1): la que manda la API por tour; la regla
 * general es sin cargo hasta 24 h antes; entre dos datos vale el más estricto. Aquí viven los tours donde la nota del
 * proveedor en la propia ficha («Este tour no admite cancelaciones») es más estricta que las horas que manda la API.
 * Los tramos vacíos son «no reembolsable». Puro.
 */
import { policyLines, type CancellationPolicy } from "@/trips/lib/cancel-policy";

const HORAS_GENERAL = 24; // cl. 5.1

/**
 * REQ-12342: cargos de los «Términos Generales» de Tangol (tangol.com/Terms, sección C, leída el 24-12-2026): 20 % con 30 días
 * o más, 30 % de 29 a 21, 60 % de 20 a 15, 75 % de 14 a 9 y 100 % con 8 o menos. Aquí, lo que se devuelve.
 */
const TERMINOS_GENERALES: CancellationPolicy["tiers"] = [{ daysBefore: 30, refundPct: 80 }, { daysBefore: 21, refundPct: 70 }, { daysBefore: 15, refundPct: 40 }, { daysBefore: 9, refundPct: 25 }, { daysBefore: 0, refundPct: 0 }];
/**
 * Programas de 2 días o más activos en los que la API manda «Términos Generales» (D1, 24-12-2026), sin los pases de autobús.
 * shortcut: lista fija; un programa nuevo con «Términos Generales» se agrega a mano, pasar a regla por texto y duración si el catálogo crece.
 */
const PROGRAMAS_TERMINOS_GENERALES = [1489, 5192, 5193, 5194, 5237, 6340, 6352, 6488, 6508, 6565, 6611, 6646, 6668, 6747, 6826, 6833, 7874, 7958, 13087, 27288, 28302,
  33368, 33375, 35494, 36518, 37655, 47813, 47844, 47982, 47984, 48009, 48011, 48014, 48015, 48016, 48072, 49175, 49178];

/** Por id de tour de Tangol; `fuente`: nota del proveedor (Tour.providerNotes, D1 de producción, 22-12-2026). */
// REQ-11835
export const CANCELACION_TANGOL: Readonly<Record<number, { tiers: CancellationPolicy["tiers"]; fuente: string }>> = {
  ...Object.fromEntries(PROGRAMAS_TERMINOS_GENERALES.map((id) => [id, { tiers: TERMINOS_GENERALES, fuente: "«Términos Generales» de Tangol, sección C" }])), // REQ-12342
  48: { tiers: [], fuente: "«Este tour no admite cancelaciones»" },
  2090: { tiers: [], fuente: "«no permite cancelaciones»" },
  47981: { tiers: [], fuente: "«Las tarifas no son reembolsables»" },
  1679: { tiers: [{ daysBefore: 15, refundPct: 100 }, { daysBefore: 7, refundPct: 50 }, { daysBefore: 0, refundPct: 0 }], fuente: "nota con tramos de 15 y 7 días" },
  2367: { tiers: [{ daysBefore: 60, refundPct: 100 }, { daysBefore: 30, refundPct: 80 }, { daysBefore: 8, refundPct: 60 }, { daysBefore: 0, refundPct: 0 }], fuente: "nota con tramos de 60, 30 y 8 días (Tren a las Nubes)" },
  1704: { tiers: [{ daysBefore: 15, refundPct: 100 }, { daysBefore: 0, refundPct: 0 }], fuente: "sin cargo hasta 15 días antes" },
  1745: { tiers: [{ daysBefore: 1, refundPct: 50 }, { daysBefore: 0, refundPct: 0 }], fuente: "devolución máxima del 50 % hasta 24 h antes" },
  795: { tiers: [{ daysBefore: 3, refundPct: 100 }], fuente: "72 h antes" },
  // «2 días hábiles» y «48 horas hábiles»: con un fin de semana en medio son 4 días corridos.
  5179: { tiers: [{ daysBefore: 4, refundPct: 100 }], fuente: "2 días hábiles" },
  5226: { tiers: [{ daysBefore: 4, refundPct: 100 }], fuente: "2 días hábiles" },
  2786: { tiers: [{ daysBefore: 4, refundPct: 100 }], fuente: "48 horas hábiles" },
};

/** La política de la nota del proveedor en la forma común del sitio; null si el tour sigue la regla de la API. */
// REQ-11835
export function politicaTangol(tourId: number): CancellationPolicy | null {
  const r = CANCELACION_TANGOL[tourId];
  return r ? { type: r.tiers.length ? "custom" : "none", tiers: r.tiers } : null;
}

/** Horas para cancelar sin cargo: la nota del proveedor, la API o las 24 h del acuerdo, lo más estricto; null si nunca es sin cargo. */
// REQ-11835
export function plazoTangol(tourId: number, horas: number | null | undefined): number | null {
  const nota = CANCELACION_TANGOL[tourId];
  const gratis = nota?.tiers.find((t) => t.refundPct === 100);
  if (nota && !gratis) return null;
  return Math.max(horas ?? 0, HORAS_GENERAL, (gratis?.daysBefore ?? 0) * 24);
}

/** Texto de la política para guardar en la ficha (español); sin nota del proveedor, el de la API tal cual. */
// REQ-11835
export function textoPoliticaTangol(tourId: number, texto: string | null): string | null {
  const p = politicaTangol(tourId);
  return p ? policyLines(p, { cancelStandard: "", cancelNone: "Esta experiencia no es reembolsable." }, "es").join(" ") : texto;
}
