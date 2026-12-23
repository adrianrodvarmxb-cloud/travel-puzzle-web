/** REQ-10777: HTML del proveedor → líneas de texto limpias (una por párrafo o viñeta). Puro. */
const ENTITIES: Record<string, string> = { "&nbsp;": " ", "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'", "&aacute;": "á", "&eacute;": "é", "&iacute;": "í", "&oacute;": "ó", "&uacute;": "ú", "&ntilde;": "ñ" };

// REQ-10777
export function decodeEntities(s: string): string {
  return s.replace(/&(?:nbsp|amp|lt|gt|quot|#39|aacute|eacute|iacute|oacute|uacute|ntilde);/g, (m) => ENTITIES[m] ?? m).replace(/&#(\d+);/g, (_m, n) => (Number(n) > 0 && Number(n) < 0x110000 ? String.fromCodePoint(Number(n)) : "")); // REQ-12267: un número fuera de rango no tumba la página
}

// REQ-10996 (pedido de ficha D5): una etiqueta en línea (negrita, cursiva, span…) no separa palabras; el proveedor
// manda «<b>navegació</b>n» y antes salía «navegació n». Las de bloque (p, div, li, br, h1…) sí separan.
const INLINE_TAG = /<\/?(?:b|strong|i|em|u|s|span|a|small|sup|sub|mark|font)(?:\s[^>]*)?>/gi;

/** Quita etiquetas y deja un solo espacio; sin saltos de línea. */
// REQ-10777 REQ-10996
export function htmlToText(html: string | null | undefined): string {
  if (!html) return "";
  return decodeEntities(html.replace(INLINE_TAG, "").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
}

// REQ-10996 (pedido de ficha D4): marca de viñeta que el proveedor escribe a mano («*Ropa cómoda», «- Faro», «• Isla»).
const BULLET_MARK = /^(?:[*\-•·–—]\s*)+/;

/** Un renglón por `<p>`, `<li>` o `<br>`; vacíos fuera. Texto plano con saltos de línea también se parte. */
// REQ-10777
export function htmlToLines(html: string | null | undefined): string[] {
  if (!html) return [];
  return html
    .replace(/<\/(p|li|div|h\d)>/gi, "\n").replace(/<br\s*\/?>/gi, "\n")
    .split(/\n+/)
    .map((l) => htmlToText(l).replace(BULLET_MARK, "").trim()) // REQ-10996
    .filter(Boolean);
}

/** Solo etiquetas seguras de formato (p, br, strong, em, ul, ol, li) sin atributos; lo demás se quita. */
// REQ-10777
export function sanitizeHtml(html: string | null | undefined): string | null {
  if (!html) return null;
  const out = html
    .replace(/<\s*(script|style|iframe)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, "")
    .replace(/<\/?(?!\/?(p|br|strong|em|b|i|ul|ol|li)\b)[^>]*>/gi, "")
    .replace(/<(p|strong|em|b|i|ul|ol|li)\b[^>]*>/gi, "<$1>")
    .replace(/<br\b[^>]*>/gi, "<br>")
    .replace(/<\/(p|strong|em|b|i|ul|ol|li)\b[^>]*>/gi, "</$1>")
    // REQ-12232: lo que no quedó como etiqueta permitida exacta (p. ej. una imagen sin cerrar) se escapa.
    .replace(/<(?!\/?(?:p|br|strong|em|b|i|ul|ol|li)>)/gi, "&lt;")
    .replace(/<p>\s*(?:&nbsp;|\s)*<\/p>/gi, "")
    .trim();
  return htmlToText(out) ? out : null;
}
