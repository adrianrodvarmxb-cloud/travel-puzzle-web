/**
 * REQ-10831, REQ-10832, REQ-10833 · Ficha única, ola 7, bloques 13 «Antes de ir» (qué llevar y requisitos), 14
 * «Condiciones» (una sola cancelación, decisión 34 / REQ-10612, y «Cómo funciona tu reserva» con el plazo único de
 * 48 horas hábiles, decisión 33 / REQ-10611) y 15 «Información importante» (notas del proveedor y la línea discreta
 * «Opera en destino: …», decisión 38 / REQ-10615, igual para todos). Sin dato, la parte no sale; nunca «N/D». Puro:
 * los pasos de la reserva llegan por parámetro (dependen de una bandera que la vista no lee).
 */
import type { FichaCancellation, FichaLang } from "./model";
import { cancellationSummary } from "./cancellation";
import { reembolsoTotal } from "@/payments/lib/reembolso-total"; // REQ-11403
import { encabezadosReembolso } from "@/trips/lib/tramos-reembolso"; // REQ-10915
import { operatedByLabel, withoutOperatorNotes } from "./operator"; // REQ-11118

const clean = (items: string[]) => [...new Set(items.map((s) => s.trim()).filter(Boolean))];

export interface BeforeYouGoView { bring: string[]; requirements: string[]; /** REQ-10907: solo cuando hay texto. */ visa?: string[] }

/** Bloque 13: qué llevar, requisitos y (REQ-10907) «Visa y requisitos», sin vacíos ni repetidos; null si no hay nada. */
// REQ-10831 REQ-10907
export function beforeYouGoView(whatToBring: string[], requirements: string[], visa: string[] = []): BeforeYouGoView | null {
  const bring = clean(whatToBring);
  const req = clean(requirements);
  const v = clean(visa);
  if (!bring.length && !req.length && !v.length) return null;
  return v.length ? { bring, requirements: req, visa: v } : { bring, requirements: req };
}

export interface ConditionsView { cancellation: string | null; /** REQ-10915: tramos de reembolso, solo si hay. */ tiers?: { head: { plazo: string; reembolso: string }; rows: { plazo: string; reembolso: string }[] }; /** REQ-12393 */ excepcion?: string; howTitle: string; howSteps: string[] }

/**
 * Bloque 14: la única política (en horas, resumida; si no hay plazo, el texto del proveedor) y «Cómo funciona tu
 * reserva» con los pasos que arma `bookingSteps` (el plazo único sale de `payment-copy.ts`). Siempre sale.
 */
// REQ-10832; REQ-11403: si cobra Travel Puzzle (`reembolsoTotal`) y hay plazo en horas, se dice que el reembolso es total, en pesos.
export function conditionsView(c: FichaCancellation | null, lang: FichaLang, how: { title: string; steps: string[] }, o: { reembolsoTotal?: boolean } = {}): ConditionsView {
  const resumen = cancellationSummary(c?.hours, lang);
  const cancellation = resumen ? (o.reembolsoTotal ? `${resumen} ${reembolsoTotal("enPlazo", lang)}` : resumen) : (c?.text?.trim() || null);
  if (c?.tabla) return { cancellation: null, howTitle: how.title, howSteps: clean(how.steps) }; // REQ-12422: se dice una sola vez, junto al precio
  return { cancellation, ...(c?.tiers?.length ? { tiers: { head: encabezadosReembolso(lang), rows: c.tiers } } : {}), ...(c?.excepcion ? { excepcion: c.excepcion } : {}), howTitle: how.title, howSteps: clean(how.steps) };
}

export interface ImportantInfoView {
  notes: string[];
  operatorLine: string | null;
  /** REQ-11073 (pedido de ficha F1): letra chica (tipo de cambio, fecha y forma de publicación del precio); solo si hay. */
  fine?: string[];
}

/** REQ-11073: notas de cómo se publicó o convirtió el precio: van en letra chica. */
const FINE_PRINT = /tipo de cambio|exchange rate|(?:taxa|tipo) de câmbio|taux de change|wechselkurs|tasso di cambio|publicado (por|en)|published (by|in)|^\s*precio por persona, desde\b|^\s*price per person, from\b/i;
/** REQ-11073: la cancelación del proveedor ya sale completa en «Condiciones» (REQ-10998): aquí no se repite. */
// REQ-11835: en los 6 idiomas; el plural de Inca World («Cancelaciones: …») sigue saliendo.
const CANCEL_NOTE = /^\s*(cancelaci[oó]n|cancellation|cancelamento|annulation|stornierung|cancellazione)\s*:/i;
const norm = (s: string) => s.toLowerCase().replace(/[.;:,\s]+$/g, "").replace(/\s+/g, " ").trim();

/** REQ-11073: fuera una nota que ya está dicha dentro de otra (p. ej. «Cualquier parada de la ruta.» suelta). */
// REQ-11073
export function withoutContainedNotes(notes: readonly string[]): string[] {
  return notes.filter((n, i) => {
    const k = norm(n);
    return !k || !notes.some((o, j) => j !== i && o.length > n.length && norm(o).includes(k));
  });
}

/** Bloque 15: notas del proveedor y «Opera en destino: X» (el modelo ya trae `operator` null cuando no se muestra). */
// REQ-10833
/**
 * REQ-10902 (comparativo con referentes, punto 7): «máximo 48 horas hábiles / no cobramos nada» salía tres veces. La
 * versión completa vive en «Cómo funciona tu reserva» (bloque 14); bajo el formulario queda la línea corta del panel; la
 * nota del proveedor que repite el plazo («Reserva bajo solicitud: …») se quita del bloque 15. Pura.
 */
const REQUEST_NOTE = /^\s*(reserva bajo solicitud|booking on request|on-request booking)\b/i;

// REQ-10902
export function withoutRequestNotes(notes: readonly string[]): string[] {
  return notes.filter((n) => !REQUEST_NOTE.test(n));
}

// REQ-10833 REQ-11073
export function importantInfoView(notes: string[], operator: string | null, lang: FichaLang, opts: { cancellationShown?: boolean } = {}): ImportantInfoView | null {
  // REQ-10895: el operador solo en la línea discreta; REQ-10902: el plazo de confirmación solo en «Cómo funciona tu reserva»
  const base = clean(withoutContainedNotes(withoutRequestNotes(withoutOperatorNotes(notes)))) // REQ-11073: sin huérfanas
    .filter((s) => !(opts.cancellationShown && CANCEL_NOTE.test(s))); // REQ-11073: la cancelación ya está en Condiciones
  const fine = base.filter((s) => FINE_PRINT.test(s));
  const n = base.filter((s) => !FINE_PRINT.test(s));
  const op = operator?.trim() || null;
  if (!n.length && !fine.length && !op) return null;
  return { notes: n, operatorLine: op ? operatedByLabel(op, lang) : null /* REQ-11118: antes «Opera en destino: X» (OPERATES) */, ...(fine.length ? { fine } : {}) };
}

// Sin uso desde REQ-11118 (operatedByLabel); se conserva por la regla de no borrar código.
export const OPERATES: Record<FichaLang, string> = { es: "Opera en destino", en: "Operated locally by", pt: "Opera no destino", fr: "Opéré sur place par", de: "Vor Ort durchgeführt von", it: "Operato a destinazione da" };

type Key = "antesDeIr" | "queLlevar" | "requisitos" | "visa" | "condiciones" | "cancelacion" | "informacion";
const TEXT: Record<Key, Record<FichaLang, string>> = {
  antesDeIr: { es: "Antes de ir", en: "Before you go", pt: "Antes de ir", fr: "Avant de partir", de: "Bevor Sie losgehen", it: "Prima di partire" },
  queLlevar: { es: "Qué llevar", en: "What to bring", pt: "O que levar", fr: "À emporter", de: "Was Sie mitbringen sollten", it: "Cosa portare" },
  requisitos: { es: "Requisitos", en: "Requirements", pt: "Requisitos", fr: "Conditions requises", de: "Voraussetzungen", it: "Requisiti" },
  visa: { es: "Visa y requisitos", en: "Visa & requirements", pt: "Visto e requisitos", fr: "Visa et exigences", de: "Visum & Voraussetzungen", it: "Visto e requisiti" }, // REQ-10907 (los de `tripCopy`)
  condiciones: { es: "Condiciones", en: "Conditions", pt: "Condições", fr: "Conditions", de: "Bedingungen", it: "Condizioni" },
  cancelacion: { es: "Cancelación", en: "Cancellation", pt: "Cancelamento", fr: "Annulation", de: "Stornierung", it: "Cancellazione" },
  informacion: { es: "Información importante", en: "Important information", pt: "Informações importantes", fr: "Informations importantes", de: "Wichtige Informationen", it: "Informazioni importanti" },
};

/** Títulos de los bloques 13–15 en el idioma del sitio. */
// REQ-10831 REQ-10832 REQ-10833
export const conditionsText = (key: Key, lang: FichaLang): string => TEXT[key][lang] ?? TEXT[key].es;
