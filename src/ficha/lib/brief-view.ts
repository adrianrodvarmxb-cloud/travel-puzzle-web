/**
 * REQ-10816 · Ficha única, ola 7, bloque 6 «En breve» (plan §3): oculto si el proveedor no se enriquece (REQ-570; FREETOUR sí, REQ-11197; su descripción no se
 * enriquece) y sin nombre del operador; si el texto lo menciona, el bloque no sale (no se reescribe a mano). Vacío,
 * no sale. Puro.
 */
import { indexableEnrichment } from "@/seo/lib/enrichment";
import { scrubDescription } from "@/tours/lib/provider-text";

export interface BriefInput { brief: string | null; provider: string; operator: string | null }

// REQ-10816
// REQ-11197: oculto solo si el proveedor no permite enriquecimiento (antes: siempre en FREETOUR); la frase que nombra
// a FREETOUR se cae (D31, mismo detector que la descripción, REQ-1240).
export function briefText({ brief, provider, operator }: BriefInput): string | null {
  if (!indexableEnrichment(provider)) return null;
  const text = (scrubDescription(brief) ?? "").trim();
  if (!text) return null;
  const op = (operator ?? "").trim().toLowerCase();
  if (op && text.toLowerCase().includes(op)) return null;
  return text;
}

/** REQ-11070 (pedido de ficha C2): lo que queda a la vista de «En breve» (unas 3 líneas en celular). */
export const BRIEF_LEAD_MAX = 280;
const MORE: Record<string, string> = { es: "Ver más", en: "Read more", pt: "Ver mais", fr: "Lire la suite", de: "Mehr anzeigen", it: "Leggi di più" };

export interface BriefParts { lead: string; rest: string | null; moreLabel: string }

/**
 * «En breve» de verdad breve: oraciones completas hasta `BRIEF_LEAD_MAX` (al menos la primera) a la vista y el resto tras
 * «Ver más». No cambia ni corta una palabra: `lead + " " + rest` es el texto original.
 */
// REQ-11070
export function briefParts(text: string | null, lang: string): BriefParts | null {
  const t = (text ?? "").trim();
  if (!t) return null;
  const moreLabel = MORE[lang] ?? MORE.es;
  if (t.length <= BRIEF_LEAD_MAX) return { lead: t, rest: null, moreLabel };
  const ends = [...t.matchAll(/[.!?](?=\s)/g)].map((m) => (m.index ?? 0) + 1);
  let cut = ends[0] ?? t.length;
  for (const e of ends) if (e <= BRIEF_LEAD_MAX) cut = e;
  const rest = t.slice(cut).trim();
  return { lead: t.slice(0, cut).trim(), rest: rest || null, moreLabel };
}

const HEADING: Record<string, string> = { es: "En breve", en: "At a glance", pt: "Em resumo", fr: "En bref", de: "Auf einen Blick", it: "In breve" };

/** Título del bloque en el idioma del sitio. */
// REQ-10816
export const briefHeading = (lang: string): string => HEADING[lang] ?? HEADING.es;
