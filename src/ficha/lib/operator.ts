/**
 * Marca que vende y operador en destino (decisión 38 del plan de la ficha única, REQ-10615; código REQ-10651).
 * Reemplaza REQ-10542 (operador en la casilla Proveedor): la marca que vende es Travel Puzzle y el operador
 * se dice en un lugar discreto, la línea «Opera en destino» de la ficha.
 * Pura: sin I/O, sin reloj y sin idioma. El dato no cambia (Tour.providerTitle sigue guardando al operador);
 * solo cambia dónde se muestra.
 */
import { mentionsPlatform } from "@/reviews/lib/platform-mention"; // REQ-11118

export const SELLER_BRAND = "Travel Puzzle";

/**
 * Proveedores cuya ficha sigue mostrando a su operador como hoy. El primer proveedor (tours con providerId
 * "freetour" o sin providerId) no cambia hasta su revisión de cumplimiento (plan, punto abierto 1).
 */
const KEEPS_OPERATOR_VISIBLE = new Set(["freetour"]);

const keeps = (providerId: string | null | undefined): boolean => !providerId?.trim() || KEEPS_OPERATOR_VISIBLE.has(providerId.trim());
const name = (operator: string | null | undefined): string | null => operator?.trim() || null;

/** Casilla «Proveedor» y tarjeta lateral: la marca que vende. */
// REQ-10651
export function sellerFor(providerId: string | null | undefined, operator: string | null | undefined): string | null {
  return keeps(providerId) ? name(operator) : SELLER_BRAND;
}

/** Texto de la línea discreta «Opera en destino: …»; null si no aplica o no hay dato. */
// REQ-10651
export function operatorLine(providerId: string | null | undefined, operator: string | null | undefined): string | null {
  return keeps(providerId) ? null : name(operator);
}

/** Operador que se nombra bajo el título; null = no se nombra. */
// REQ-10651
export function underTitleOperator(providerId: string | null | undefined, operator: string | null | undefined): string | null {
  return keeps(providerId) ? name(operator) : null;
}

/** ¿«En breve» nombra al operador? */
// REQ-10651
export function operatorInBrief(providerId: string | null | undefined): boolean {
  return keeps(providerId);
}

/**
 * REQ-10895 (revisión visual del PO, 26-11-2026): el operador se dice una sola vez, en la línea discreta «Opera en
 * destino» (decisión 38). Las notas del proveedor que lo repiten («Operador local: …», «Operado por …», «Local
 * operator: …», «Operated by …») se quitan del bloque 15. Pura.
 */
const OPERATOR_NOTE = /^\s*(operador\s+local|operado\s+por|opera\s+en\s+destino|local\s+operator|operated\s+by)\b/i;

// REQ-10895
export function withoutOperatorNotes(notes: readonly string[]): string[] {
  return notes.filter((n) => !OPERATOR_NOTE.test(n));
}

/**
 * REQ-11118 (Regla A, PO 5-12-2026): «Operado por {operador}» en tarjetas y fichas de proveedores que no son FREETOUR,
 * en español e inglés (los otros idiomas, con la misma forma). Reemplaza la redacción «Opera en destino: X» de la
 * decisión 38 (REQ-10651); el lugar y la regla de una sola mención (REQ-10895) no cambian. Sin nombre, o si el nombre
 * menciona a FREETOUR, null. Quien llama decide que el proveedor no es FREETOUR (FREETOUR no cambia). Pura.
 */
const OPERATED_BY: Record<string, string> = { es: "Operado por", en: "Operated by", pt: "Operado por", fr: "Opéré par", de: "Durchgeführt von", it: "Operato da" };

// REQ-11118
export function operatedByLabel(operator: string | null | undefined, lang: string): string | null {
  const n = name(operator);
  if (!n || mentionsPlatform(n)) return null;
  return `${OPERATED_BY[lang] ?? OPERATED_BY.es} ${n}`;
}

/**
 * REQ-11189 (PO, 11-12-2026, «Línea discreta al final»): al final de la ficha, la marca que vende y el operador en una sola
 * línea: «Vendido por Travel Puzzle · Operado por X». Misma regla que `operatedByLabel` (sin nombre o si menciona a la
 * plataforma, null). Pura.
 */
const SOLD_BY: Record<string, string> = { es: "Vendido por", en: "Sold by", pt: "Vendido por", fr: "Vendu par", de: "Verkauft von", it: "Venduto da" };

// REQ-11189
export function soldAndOperatedLabel(operator: string | null | undefined, lang: string): string | null {
  const operated = operatedByLabel(operator, lang);
  return operated ? `${SOLD_BY[lang] ?? SOLD_BY.es} ${SELLER_BRAND} · ${operated}` : null;
}

/**
 * REQ-11209 (PO, 11-12-2026, tras la revisión de cumplimiento con FREETOUR): en FREETOUR Travel Puzzle no cobra (free tour
 * a propina; los de pago los cobra FREETOUR), así que no dice «Vendido por» sino «Reserva con Travel Puzzle · Operado por X»
 * (Modo 2: el cliente reserva con Travel Puzzle). Misma regla de nombre que `operatedByLabel`. Pura.
 */
const BOOK_WITH: Record<string, string> = { es: "Reserva con", en: "Book with", pt: "Reserve com", fr: "Réservez avec", de: "Buchen bei", it: "Prenota con" };

// REQ-11209
export function bookedWithAndOperatedLabel(operator: string | null | undefined, lang: string): string | null {
  const operated = operatedByLabel(operator, lang);
  return operated ? `${BOOK_WITH[lang] ?? BOOK_WITH.es} ${SELLER_BRAND} · ${operated}` : null;
}

/** REQ-11189: el operador va al final (pie) y no en «Información importante». false = como REQ-11118. */
export const OPERATOR_AT_END = true;

/**
 * PO, 16 dic 2026 («Sí y también en los que tienen API. Todo esto va para todos en los que aplique»; folio pendiente por
 * el congelamiento, se asigna el 21 dic). Como GetYourGuide y Viator: el operador se nombra una sola vez («Vendido por
 * Travel Puzzle · Operado por X») y en el voucher. En el punto de encuentro, «Preséntate con el anfitrión de X» pasa a
 * «Preséntate con tu guía». Las notas de precio que explican tarifas variables o dinámicas del operador («… así que lo
 * confirmamos al cotizar») se quitan: el precio ya va en la moneda del proveedor y en pesos. FREETOUR no pasa por aquí
 * (reglas de marca propias). Puras; reversibles con `MENCIONES_COMO_REFERENTES`.
 */
export const MENCIONES_COMO_REFERENTES = true;

const escRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// REQ-11462
export function withoutOperatorInMeeting(text: string | null, operator: string | null | undefined): string | null {
  const op = name(operator);
  if (!MENCIONES_COMO_REFERENTES || !text || !op) return text;
  const n = escRe(op);
  return text
    .replace(new RegExp(`\\bcon\\s+(?:el|la|los|las)\\s+(?:anfitri[oó]n(?:a|es)?|personal|gu[ií]as?|representantes?|equipo|staff)\\s+de\\s+${n}`, "gi"), "con tu guía")
    .replace(new RegExp(`\\bwith\\s+(?:the|your)\\s+(?:host|staff|guide|representative|team)\\s+(?:of|from)\\s+${n}`, "gi"), "with your guide");
}

const PRICE_DISCLAIMER = /(tarifas?\s+(?:variables?|din[aá]micas?)|lo\s+confirmamos\s+al\s+cotizar|dynamic\s+(?:rates?|pricing)|variable\s+rates?)/i;

/** REQ-11463 (auditoría de costos, 17 dic): oraciones que dicen que el precio puede cambiar o que se confirma antes de cobrar. */
const PRICE_SENTENCE = /(^|(?<=[.!?])\s+)[^.!?]*?(?:ajustar el precio|adjust the price|precio final[^.!?]*antes de cobrar|final price[^.!?]*before charging|disponibilidad[^.!?]*antes de (?:cualquier )?cobr|availability[^.!?]*before (?:any )?charg)[^.!?]*[.!?]?/gi;

/**
 * REQ-11463 (PO, 17-12-2026, opción C del PR #1352): notas de cómo publicó o convirtió el precio el operador que
 * avisan que puede cambiar o que se confirma al reservar (Big Bus: «Precio … publicado por el operador … puede cambiar
 * por promociones o temporada», «Precio publicado en GBP y convertido a USD …; se confirma al reservar»). El precio ya
 * es final en pesos con la moneda del proveedor: la nota entera se quita.
 */
const PRICE_PUBLISHED = /\b(?:precio|price)\b[^.]*\b(?:publicad[oa]|published|convertid[oa]|converted)\b[^.]*(?:puede cambiar|may change|se confirma al reservar|confirmed (?:at|when) booking)/i;
/** REQ-11463: «tu asesor te comparte …» → «te compartimos …» (sin «asesor», como los referentes). */
const ADVISOR_SHARES: [RegExp, string][] = [[/\btu asesor te comparte\b/gi, "te compartimos"], [/\byour advisor shares\b/gi, "we share"]];

// REQ-11463
export function withoutPriceDisclaimerNotes(notes: readonly string[]): string[] {
  if (!MENCIONES_COMO_REFERENTES) return [...notes];
  return notes
    .filter((n) => !PRICE_DISCLAIMER.test(n) && !PRICE_PUBLISHED.test(n))
    .map((n) => ADVISOR_SHARES.reduce((acc, [re, by]) => acc.replace(re, by), n))
    .map((n) => n.replace(PRICE_SENTENCE, "").replace(/\s{2,}/g, " ").trim())
    .filter((n) => n.length > 0);
}

/**
 * REQ-11464 (PO, 16 dic 2026: «asegura que solo se menciona una sola vez al proveedor como lo hacen referentes»): en
 * los textos del proveedor (en breve, descripción, itinerario, incluye, punto de encuentro, notas…) su nombre pasa a
 * «el operador». El nombre queda solo en «Vendido por Travel Puzzle · Operado por X» y en el voucher. Se cubren el
 * nombre completo y el corto sin «Tours/Travel/Peru» («Big Bus Tours» → «Big Bus»). Puro.
 */
const GENERIC_TAIL = /\s+(tours?|travel|per[uú]|experience)$/i;
const OP_WORDS = {
  es: { de: "del operador", por: "por el operador", con: "con el operador", agencia: "agencia del operador", bare: "el operador", Bare: "El operador" },
  en: { de: "of the operator", por: "by the operator", con: "with the operator", agencia: "the operator's office", bare: "the operator", Bare: "The operator" },
  // REQ-11427 REQ-11527: antes pt/fr/de/it usaban el inglés (p. ej. «El anfitrión of the operator» en /fr/).
  pt: { de: "do operador", por: "pelo operador", con: "com o operador", agencia: "a agência do operador", bare: "o operador", Bare: "O operador" },
  fr: { de: "de l'opérateur", por: "par l'opérateur", con: "avec l'opérateur", agencia: "l'agence de l'opérateur", bare: "l'opérateur", Bare: "L'opérateur" },
  de: { de: "des Veranstalters", por: "vom Veranstalter", con: "mit dem Veranstalter", agencia: "das Büro des Veranstalters", bare: "der Veranstalter", Bare: "Der Veranstalter" },
  it: { de: "dell'operatore", por: "dall'operatore", con: "con l'operatore", agencia: "l'agenzia dell'operatore", bare: "l'operatore", Bare: "L'operatore" },
} as const;
const LOCALMENTE: Record<keyof typeof OP_WORDS, string> = { es: "localmente", en: "locally", pt: "localmente", fr: "localement", de: "vor Ort", it: "localmente" };

/**
 * REQ-11427 REQ-11527: un texto del proveedor que aún no tiene traducción llega en español aunque la página sea /fr/ (cae al
 * español). Las palabras que reemplazan al nombre van en el idioma del TEXTO, no en el de la página: así no sale
 * «El anfitrión of the operator». Señales solo del español (no del portugués, francés ni italiano).
 */
const SOLO_ESPANOL = /\b(el|los|las|y|tu|te|usted|desde|hasta|afuera|tambi[eé]n|despu[eé]s|seg[uú]n)\b/gi;
export function idiomaDelTexto(text: string, lang: string): keyof typeof OP_WORDS {
  if (lang === "es") return "es";
  if ((text.match(SOLO_ESPANOL) ?? []).length >= 2) return "es";
  return (lang in OP_WORDS ? lang : "en") as keyof typeof OP_WORDS;
}

// REQ-11464
export function withoutOperatorName(text: string, operator: string | null | undefined, lang: string): string {
  const op = name(operator);
  if (!MENCIONES_COMO_REFERENTES || !text || !op) return text;
  const short = op.replace(GENERIC_TAIL, "").trim();
  const names = [...new Set([op, short.length >= 4 ? short : op])].sort((a, b) => b.length - a.length).map(escRe);
  const n = `(?:${names.join("|")})`;
  const tl = idiomaDelTexto(text, lang); // REQ-11427 REQ-11527
  const w = OP_WORDS[tl];
  return text
    .replace(new RegExp(`\\b(operad[oa]s?|operated)\\s+(?:por|by)\\s+${n}\\b`, "gi"), (_m, v: string) => `${v} ${LOCALMENTE[tl]}`)
    .replace(new RegExp(`\\b(la\\s+)?(agencia)\\s+(?:de\\s+)?${n}\\b`, "gi"), (_m, la: string | undefined, ag: string) => (tl === "es" ? `${la ?? ""}${ag} del operador` : w.agencia))
    .replace(new RegExp(`\\b(?:de|of)\\s+${n}\\b`, "gi"), w.de)
    .replace(new RegExp(`\\b(?:por|by)\\s+${n}\\b`, "gi"), w.por)
    .replace(new RegExp(`\\b(?:con|with)\\s+${n}\\b`, "gi"), w.con)
    .replace(new RegExp(`(^|[.!?]\\s+|\\n)${n}\\b`, "g"), (_m, lead: string) => `${lead}${w.Bare}`)
    .replace(new RegExp(`\\b${n}\\b`, "g"), w.bare);
}
