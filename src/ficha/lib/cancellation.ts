/**
 * Una sola política de cancelación por ficha (decisión 34 del plan de la ficha única, REQ-10612; código REQ-10655).
 * Gate REQ-10654 (PO, 14 nov 2026): cuando el proveedor manda dos plazos distintos, la ficha muestra «el más
 * estricto»: el que pide más anticipación. Así nunca se promete al cliente más de lo que el proveedor da.
 * Pura: sin I/O, sin reloj; los textos van por idioma fijo (INC-001).
 */
export interface SingleCancellation {
  /** Horas de anticipación para cancelar sin cargo; null si no se conocen. */
  hours: number | null;
  /** Texto del proveedor, solo cuando no hay plazo en horas (nunca los dos a la vez). */
  text: string | null;
}

const UNIT_HOURS: [RegExp, number][] = [[/^(h|hs|hr|hrs|hora|horas)$/, 1], [/^(d|dia|dias|día|días)$/, 24]];

/** Plazo que dice el texto libre del proveedor («Gratis Hasta 48hs Antes», «Gratis Hasta 7 Días Antes»); null si no dice uno. */
// REQ-10655
// REQ-11465: solo cuenta un plazo en una frase que diga gratis o sin cargo, sin porcentaje parcial, y nunca si el texto
// dice que no es reembolsable («Reembolso del 50 % hasta 48 h» ya no se vuelve «gratis hasta 48 h»).
const FREE_CUE = /(gratis|gratuit[ao]|sin\s+(?:cargo|costo|penalidad)|free|reembolso\s+(?:total|íntegro|del\s+100\s*%))/i;
const PARTIAL = /\b\d{1,2}\s*%/;
const NOT_REFUNDABLE = /(no\s+reembolsable|sin\s+reembolso|non-?refundable)/i;
export function hoursFromPolicyText(text: string | null | undefined): number | null {
  const t = text ?? "";
  if (NOT_REFUNDABLE.test(t)) return null; // REQ-11465
  for (const s of t.split(/[.;\n]/)) {
    const m = /hasta\s+(\d{1,3})\s*([a-záéíóú]+)/i.exec(s);
    if (!m || !FREE_CUE.test(s) || PARTIAL.test(s)) continue; // REQ-11465
    const unit = UNIT_HOURS.find(([re]) => re.test(m[2].toLowerCase()));
    const n = Number(m[1]);
    if (unit && n > 0) return n * unit[1];
  }
  return null;
}

/** De los plazos del dato estructurado y del texto, el más estricto; si no hay ninguno, el texto tal cual. */
// REQ-10655
export function singleCancellation(i: { structuredHours: (number | null | undefined)[]; text: string | null | undefined }): SingleCancellation {
  const fromText = hoursFromPolicyText(i.text);
  const all = [...i.structuredHours, fromText].filter((h): h is number => typeof h === "number" && Number.isFinite(h) && h > 0);
  if (all.length) return { hours: Math.max(...all), text: null };
  return { hours: null, text: i.text?.trim() || null };
}

/** El plazo más estricto entre los que se conocen (gate REQ-10654): la reserva y el comprobante dicen el mismo que la ficha. */
// REQ-11725
export const strictestHours = (...hours: (number | null | undefined)[]): number | null => singleCancellation({ structuredHours: hours, text: null }).hours;

const SUMMARY = {
  es: { h: (n: number) => `Cancelación sin cargo hasta ${n} h antes de la salida.`, d: (n: number) => `Cancelación sin cargo hasta ${n} días antes de la salida.` },
  en: { h: (n: number) => `Free cancellation up to ${n} h before departure.`, d: (n: number) => `Free cancellation up to ${n} days before departure.` },
  pt: { h: (n: number) => `Cancelamento sem custo até ${n} h antes da saída.`, d: (n: number) => `Cancelamento sem custo até ${n} dias antes da saída.` },
  fr: { h: (n: number) => `Annulation sans frais jusqu'à ${n} h avant le départ.`, d: (n: number) => `Annulation sans frais jusqu'à ${n} jours avant le départ.` },
  de: { h: (n: number) => `Kostenlose Stornierung bis ${n} Std. vor Abfahrt.`, d: (n: number) => `Kostenlose Stornierung bis ${n} Tage vor Abfahrt.` },
  it: { h: (n: number) => `Cancellazione gratuita fino a ${n} h prima della partenza.`, d: (n: number) => `Cancellazione gratuita fino a ${n} giorni prima della partenza.` },
};

// REQ-10998 (pedido de ficha D3): junto al precio va solo una etiqueta corta; la frase completa queda en «Condiciones».
const TAG = {
  es: { h: (n: number) => `Cancelación gratis hasta ${n} h`, d: (n: number) => `Cancelación gratis hasta ${n} días` },
  en: { h: (n: number) => `Free cancellation up to ${n} h`, d: (n: number) => `Free cancellation up to ${n} days` },
  pt: { h: (n: number) => `Cancelamento grátis até ${n} h`, d: (n: number) => `Cancelamento grátis até ${n} dias` },
  fr: { h: (n: number) => `Annulation gratuite jusqu'à ${n} h`, d: (n: number) => `Annulation gratuite jusqu'à ${n} jours` },
  de: { h: (n: number) => `Kostenlose Stornierung bis ${n} Std.`, d: (n: number) => `Kostenlose Stornierung bis ${n} Tage` },
  it: { h: (n: number) => `Cancellazione gratuita fino a ${n} h`, d: (n: number) => `Cancellazione gratuita fino a ${n} giorni` },
};
// REQ-11427: cada idioma del sitio con su texto (antes pt/fr/de/it caían a inglés).
const byLang = <T,>(m: Record<string, T>, lang: string): T => m[lang] ?? m.en;

/** Etiqueta corta del mismo plazo, para el panel y la barra; en días desde 72 h cuando es exacto. */
// REQ-10998
export function cancellationTag(hours: number | null | undefined, lang: string): string | null {
  if (typeof hours !== "number" || !Number.isFinite(hours) || hours <= 0) return null;
  const t = byLang(TAG, lang);
  return hours >= 72 && hours % 24 === 0 ? t.d(hours / 24) : t.h(hours);
}

/** El mismo plazo, resumido junto al título; en días desde 72 h cuando es exacto. */
// REQ-10655
export function cancellationSummary(hours: number | null | undefined, lang: string): string | null {
  if (typeof hours !== "number" || !Number.isFinite(hours) || hours <= 0) return null;
  const t = byLang(SUMMARY, lang);
  return hours >= 72 && hours % 24 === 0 ? t.d(hours / 24) : t.h(hours);
}
