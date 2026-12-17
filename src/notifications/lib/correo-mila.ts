// Puro · INC-039 (REQ-11470, REQ-11471, REQ-11472; PO, 16-12-2026: «no puede volver a suceder que diga Mila y firme yo u
// otra persona»). Último filtro de todo correo que sale del buzón de Mila: firma propia, presentación la primera vez que
// le escribe a alguien y copia SIEMPRE a Adri y a Claudia. Sin red, sin base, sin reloj.
import { MILA_COPIAS, MILA_NOMBRE, firmaMila } from "./remitente-mila";

const INTERNO = /@travelpuzzle\.com\.mx$/i;

/** REQ-11471: lo que dice Mila la primera vez que le escribe a alguien. El aviso de IA va en la firma (PO, 16-12-2026). */
export function presentacionMila(idioma?: string): string {
  return idioma === "en"
    ? `I'm ${MILA_NOMBRE}, from the Commercial team at Travel Puzzle. From now on I'll be handling the follow-up on these matters. Adrián Rodvar and Claudia Rodríguez are copied on every email.`
    : `Soy ${MILA_NOMBRE}, del área Comercial de Travel Puzzle. A partir de ahora llevaré el seguimiento de estos temas. Adrián Rodvar y Claudia Rodríguez van en copia en cada correo.`;
}

// REQ-11470: líneas de firma de otra persona (las de Adri y Claudia que salieron el 15-12-2026, y la vieja de Mila sin apellido).
const FIRMA_AJENA = [
  /^adri[áa]n rodvar$/i, /^claudia rodr[íi]guez$/i, /^director growth marketing\b/i, /^founder & ceo\b/i,
  /^mila$/i, /^del equipo de travel puzzle$/i, /^travel puzzle team$/i,
];

/** REQ-11470: líneas del texto que son la firma de alguien que no es Mila (vacío = ninguna). */
export function firmaAjena(texto: string): string[] {
  return texto.split("\n").map((l) => l.trim()).filter((l) => FIRMA_AJENA.some((re) => re.test(l)));
}

/** REQ-11471: destinatarios de fuera (los de travelpuzzle.com.mx ya la conocen). */
export const externos = (para: string[]) => para.map((x) => x.trim().toLowerCase()).filter((x) => x.includes("@") && !INTERNO.test(x));

const idiomaDe = (texto: string) => (texto.trimEnd().endsWith(firmaMila("en")) ? "en" : "es");
const SALUDO = /^(hola|hello|hi|dear|estimad[oa]s?|buen[oa]s?)\b.*[:,]$/i;
const html = (t: string) => t.split("\n").map((l) => `<p>${l.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")}</p>`).join("");

export interface EntradaMila { to: string[]; cc?: string[]; text: string; html?: string }
export type SalidaMila<T> = { ok: true; correo: T & { cc: string[]; text: string; html?: string }; idioma: "es" | "en" } | { ok: false; motivo: string };

/**
 * INC-039: arma el correo final de Mila. Firma: si no termina con la de Mila, se agrega; si a alguien de fuera le llega con
 * la firma de otra persona, NO sale (motivo). Presentación: solo si `presentar`, después del saludo. Copias: Adri y Claudia
 * siempre (salvo el destinatario mismo). Si traía html, se rehace del texto final (los correos de Mila son texto).
 */
// REQ-11470, REQ-11471, REQ-11472
export function prepararCorreoMila<T extends EntradaMila>(c: T, o: { presentar: boolean; idioma?: "es" | "en" }): SalidaMila<T> {
  const fuera = externos(c.to).length > 0;
  const ajenas = firmaAjena(c.text);
  if (fuera && ajenas.length) return { ok: false, motivo: `firma de otra persona (${ajenas.join(", ")}); Mila firma como ${MILA_NOMBRE}` };
  let text = c.text.trimEnd();
  const yaFirmado = text.endsWith(firmaMila("es")) || text.endsWith(firmaMila("en"));
  const idioma = o.idioma ?? (yaFirmado ? idiomaDe(text) : "es");
  if (!yaFirmado) text = `${text}\n\n${firmaMila(idioma)}`;
  if (o.presentar && fuera && !text.includes(presentacionMila(idioma))) {
    const lineas = text.split("\n");
    const i = SALUDO.test(lineas[0]?.trim() ?? "") ? 1 : 0;
    const resto = lineas.slice(i).join("\n").replace(/^\n+/, "");
    text = [...lineas.slice(0, i), ...(i ? [""] : []), presentacionMila(idioma), "", resto].join("\n");
  }
  const para = c.to.map((x) => x.trim().toLowerCase());
  const cc = [...new Set([...(c.cc ?? []).map((x) => x.trim().toLowerCase()), ...MILA_COPIAS])].filter((x) => x && !para.includes(x));
  return { ok: true, idioma, correo: { ...c, cc, text, ...(c.html !== undefined && { html: html(text) }) } };
}
