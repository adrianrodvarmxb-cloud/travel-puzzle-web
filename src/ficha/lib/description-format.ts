/**
 * REQ-11066 · Pedido de ficha M2, M3 y anexo F9 (PO, 30-11-2026): la descripción del proveedor se acomoda para leerse,
 * sin reescribir una sola palabra (el voseo y el texto del proveedor quedan tal cual):
 * - M2: párrafos largos en bloques de 2 oraciones; las «paradas» que el proveedor escribe con guion («- Conchero…»)
 *   pasan a lista real, y si empiezan con «Nombre: …» el nombre va en negrita.
 * - M3/F9: negritas solo para nombres cortos (lugares, paradas); una negrita de más de 5 palabras se quita (frases a
 *   media oración), sin negritas vacías, dobles ni anidadas; espacios dobles y `&nbsp;` fuera.
 * Recibe HTML ya saneado (`sanitizeHtml`: p, br, strong, em, b, i, ul, ol, li sin atributos). FREETOUR no pasa por aquí
 * (su descripción no se toca, REQ-570). Puro.
 */
import { htmlToText } from "./text";

/** Más palabras que esto en una negrita = frase, no nombre: se deja como texto normal (F9). */
export const MAX_BOLD_WORDS = 5;
/** Un párrafo con más caracteres que esto se parte en bloques de 2 oraciones (M2). */
export const LONG_PARAGRAPH = 320;
/** M2: el nombre de una parada («Interpretación de la flora de la isla: …») va en negrita hasta este largo. */
export const MAX_LABEL_WORDS = 7;
const SENTENCES_PER_BLOCK = 2;
const LIST_MARK = /^\s*(?:[-–•*·])\s+/;
const LABEL = /^([^<>:]{2,60}):\s+/;

const words = (html: string) => htmlToText(html).split(/\s+/).filter(Boolean).length;

/** Negritas: una sola forma (`strong`), sin anidar, sin vacías, unidas si se tocan y solo para nombres cortos. */
function normalizeBold(html: string): string {
  let s = html.replace(/<(\/?)b>/gi, "<$1strong>").replace(/<(\/?)i>/gi, "<$1em>");
  // Anidadas: solo cuenta la de afuera.
  let depth = 0;
  s = s.replace(/<(\/?)strong>/gi, (_, close: string) => {
    if (close) { depth = Math.max(0, depth - 1); return depth === 0 ? "</strong>" : ""; }
    depth += 1;
    return depth === 1 ? "<strong>" : "";
  });
  for (let k = 0; k < 3; k += 1) {
    s = s
      .replace(/<strong>(\s*)<\/strong>/gi, "$1")
      .replace(/<\/strong>(\s*)<strong>/gi, "$1")
      .replace(/<strong>(\s+)/gi, "$1<strong>")
      .replace(/(\s+)<\/strong>/gi, "</strong>$1");
  }
  return s.replace(/<strong>([\s\S]*?)<\/strong>/gi, (m, inner: string) => (words(inner) > MAX_BOLD_WORDS ? inner : m));
}

/** Corta un párrafo en oraciones sin partir una negrita o cursiva abierta. */
function sentences(html: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let start = 0;
  const re = /<(\/?)(?:strong|em)>|[.!?](?=\s+(?:<(?:strong|em)>)?[¿¡"«A-ZÁÉÍÓÚÑ])/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    if (m[0].startsWith("<")) { depth += m[1] ? -1 : 1; continue; }
    if (depth !== 0) continue;
    out.push(html.slice(start, m.index + 1).trim());
    start = m.index + 1;
  }
  const rest = html.slice(start).trim();
  if (rest) out.push(rest);
  return out.filter((x) => htmlToText(x));
}

type Part = { kind: "p"; html: string } | { kind: "li"; html: string } | { kind: "raw"; html: string };

function partsOf(html: string): Part[] {
  const parts: Part[] = [];
  const re = /<(p|ul|ol)>([\s\S]*?)<\/\1>/gi;
  let last = 0;
  let m: RegExpExecArray | null;
  const loose = (chunk: string) => {
    for (const piece of chunk.split(/<br>/i)) if (htmlToText(piece)) parts.push({ kind: "p", html: piece.trim() });
  };
  while ((m = re.exec(html))) {
    loose(html.slice(last, m.index));
    if (m[1].toLowerCase() === "p") {
      for (const piece of m[2].split(/<br>/i)) if (htmlToText(piece)) parts.push({ kind: "p", html: piece.trim() });
    } else parts.push({ kind: "raw", html: m[0] });
    last = m.index + m[0].length;
  }
  loose(html.slice(last));
  return parts.map((p): Part => {
    if (p.kind !== "p" || !LIST_MARK.test(htmlToText(p.html))) return p;
    let item = p.html.replace(/^((?:<(?:strong|em)>)?)\s*[-–•*·]\s+/, "$1");
    if (!/^<strong>/.test(item)) {
      const label = LABEL.exec(item);
      if (label && words(label[1]) <= MAX_LABEL_WORDS) item = `<strong>${label[1].trim()}</strong>: ${item.slice(label[0].length)}`;
    }
    return { kind: "li", html: item };
  });
}

/** Bloques de 2 oraciones para un párrafo largo; corto, tal cual. */
function paragraphBlocks(html: string): string[] {
  if (htmlToText(html).length <= LONG_PARAGRAPH) return [html];
  const ss = sentences(html);
  const out: string[] = [];
  for (let k = 0; k < ss.length; k += SENTENCES_PER_BLOCK) out.push(ss.slice(k, k + SENTENCES_PER_BLOCK).join(" "));
  return out;
}

/**
 * PO, 16 dic 2026 (ficha de Extime; «esto es para todos los proveedores que no tengan API»; folio pendiente por el
 * congelamiento, se asigna el 21 dic): la oración que repite que se confirma la disponibilidad antes de cobrar
 * («Tu asesor de Travel Puzzle confirma la disponibilidad con Extime Travel antes de cualquier cobro.») se quita de la
 * descripción. El proceso completo ya vive en «Cómo funciona tu reserva» (mismo criterio que REQ-10902). Solo esa
 * oración; el resto del texto del proveedor queda igual. Puro.
 */
const REQUEST_SENTENCE = /(^|[.!?]\s+|>\s*)[^.!?<>]*?(?:disponibilidad|availability)[^.!?<>]*?(?:antes de cualquier cobro|antes de cobrar|before any charge|before charging)[^.!?<>]*[.!?]?/gi;
// REQ-11459 (auditoría 16 dic): la variante de Big Bus «Tu asesor de Travel Puzzle confirma la disponibilidad y compra el boleto por ti».
const ADVISOR_SENTENCE = /(^|[.!?]\s+|>\s*)[^.!?<>]*?(?:asesor de Travel Puzzle|Travel Puzzle advisor)[^.!?<>]*?(?:disponibilidad|availability)[^.!?<>]*[.!?]?/gi;
export const QUITAR_AVISO_DISPONIBILIDAD = true;

// REQ-11459
export function withoutRequestSentence(html: string): string {
  if (!QUITAR_AVISO_DISPONIBILIDAD) return html;
  const drop = (_m: string, lead: string) => lead.replace(/\s+$/, "");
  return html.replace(REQUEST_SENTENCE, drop).replace(ADVISOR_SENTENCE, drop);
}

// REQ-11066
export function formatDescription(html: string | null): string | null {
  if (!html) return null;
  const clean = normalizeBold(withoutRequestSentence(html.replace(/&nbsp;/gi, " "))).replace(/[ \t ]{2,}/g, " ");
  const out: string[] = [];
  let list: string[] = [];
  const flush = () => { if (list.length) out.push(`<ul>${list.map((li) => `<li>${li}</li>`).join("")}</ul>`); list = []; };
  for (const p of partsOf(clean)) {
    if (p.kind === "li") { list.push(p.html.trim()); continue; }
    flush();
    if (p.kind === "raw") out.push(p.html);
    else for (const b of paragraphBlocks(p.html.trim())) out.push(`<p>${b}</p>`);
  }
  flush();
  const result = out.join("");
  return htmlToText(result) ? result : null;
}
