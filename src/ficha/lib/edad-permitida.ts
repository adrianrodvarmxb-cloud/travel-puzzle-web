/**
 * REQ-11775 · Edad permitida que el proveedor escribe en sus textos («Solo apta para personas entre 18 y 50 años»,
 * «Edad mínima: 12 años», «Menores de 6 años NO pueden realizar esta excursión»). La API manda aparte la tarifa de niño
 * (3 a 9 años) aunque el texto la prohíba: el límite del texto manda en la ficha y en la reserva.
 * Solo reglas firmes: lo «recomendado», las gratuidades, el alcohol y la edad de una actividad opcional no limitan.
 * Con varios límites (dos opciones) vale el más amplio: el que cumplen todas. Entrada en español. Puro.
 */
import { htmlToLines } from "./text";
import type { FichaKeyFacts, FichaLang } from "./model";

export interface EdadPermitida { min: number | null; max: number | null }

const NO_ES_REGLA = /recom|aconsej|ideal|alcohol|degustacion|consum|gratis|no (?:pagan|abonan)|descuento|tarifa|tirolesa|canoas|(?:tomar|realizar) la cabalgata|snorkel/;
const MIN = [
  /edad minima[^0-9]{0,60}(\d{1,2})\b/g,
  /minimo de edad[^0-9]{0,60}(\d{1,2})\b/g,
  /minimo (\d{1,2}) anos de edad/g,
  /menores de (\d{1,2}) anos,? no pueden (?!viajar)/g,
  /no (?:se permiten?|se aceptan?|aceptamos|(?:es |son )?(?:apt[oa]s?|accesibles?))(?: para)?(?: ninos)? menores de (\d{1,2})\b/g,
  /(?:exclusiv[oa]|apt[oa]|permitid[oa]|deben ser)(?: para)? mayores de (\d{1,2})\b/g,
  /prohibido el (?:ingreso|acceso)[^0-9]{0,40} menores de (\d{1,2}) anos/g,
  /(?:debe tener al menos|^tener mas de) (\d{1,2}) anos/g,
  /(?:^|^edad:? |^actividad |^excursion para ninos |^ninos |participantes |personas |publico )(?:desde|a partir de)(?: los)? (\d{1,2}) anos/g,
  /^actividad apta a partir de los (\d{1,2}) anos/g,
];
/** Rango cerrado: solo si el tope es de adulto mayor; «se aceptan menores entre 4 y 18» no lo es. */
const RANGO = /(?:apt[oa] para personas|pueden realizarla personas|disponible para participantes|permitido de edad|^personas)(?: de)?(?: entre)? (\d{1,2}) (?:y|a) (\d{2}) anos/g;

const plano = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

function frases(html: string | null | undefined): string[] {
  const texto = htmlToLines(html).join("\n").replace(/:\s*\n\s*/g, ": ");
  return texto.split(/[\n.;*•|]|\s\/\s|(?:^|\s)-\s?(?=\S)|-\s/).map((f) => plano(f).replace(/^[^a-z0-9]+/, "")).filter(Boolean);
}

// REQ-11775
export function edadPermitida(textos: readonly (string | null | undefined)[]): EdadPermitida | null {
  const min: number[] = [];
  const max: number[] = [];
  for (const f of textos.flatMap(frases)) {
    if (NO_ES_REGLA.test(f)) continue;
    for (const re of MIN) for (const m of f.matchAll(re)) min.push(Number(m[1]));
    for (const m of f.matchAll(RANGO)) if (Number(m[2]) >= 40) { min.push(Number(m[1])); max.push(Number(m[2])); }
  }
  const validos = min.filter((n) => n >= 1 && n <= 21);
  if (!validos.length && !max.length) return null;
  return { min: validos.length ? Math.min(...validos) : null, max: max.length ? Math.max(...max) : null };
}

/** La tarifa de niño y de bebé, recortada a la edad permitida; null si ningún niño con tarifa puede ir. */
// REQ-11775
export function edadesConLimite(ages: FichaKeyFacts["ages"], permitida: EdadPermitida | null | undefined): FichaKeyFacts["ages"] {
  const min = permitida?.min;
  if (!ages || !min) return ages;
  if (min > ages.childTo) return null;
  const { childFrom, childTo, infantFrom, infantTo } = ages;
  const bebes = infantFrom !== undefined && infantTo !== undefined && infantTo >= min ? { infantFrom: Math.max(infantFrom, min), infantTo } : {};
  return { childFrom: Math.max(childFrom, min), childTo, ...bebes };
}

/** Qué menores se pueden reservar con su tarifa; sin edad mínima, los que ofrezca la tarifa. `ages` ya recortadas. */
// REQ-11775
export function menoresPermitidos(ages: FichaKeyFacts["ages"], permitida: EdadPermitida | null | undefined): { ninos: boolean; bebes: boolean } {
  if (!permitida?.min) return { ninos: true, bebes: true };
  return { ninos: ages !== null, bebes: ages?.infantTo !== undefined };
}

interface Copy { label: string; rango: (a: number, b: number) => string; exacta: (n: number) => string; desde: (n: number) => string; hasta: (n: number) => string; tarifaNino: string; si: string; no: string }
const COPY: Record<FichaLang, Copy> = {
  es: { label: "Edad permitida", rango: (a, b) => `${a} a ${b} años`, exacta: (n) => `${n} años`, desde: (n) => `desde ${n} años`, hasta: (n) => `hasta ${n} años`, tarifaNino: "Tarifa de niño", si: "Sí", no: "No" },
  en: { label: "Age allowed", rango: (a, b) => `${a} to ${b} years`, exacta: (n) => `${n} years`, desde: (n) => `from ${n} years`, hasta: (n) => `up to ${n} years`, tarifaNino: "Child rate", si: "Yes", no: "No" },
  pt: { label: "Idade permitida", rango: (a, b) => `${a} a ${b} anos`, exacta: (n) => `${n} anos`, desde: (n) => `a partir de ${n} anos`, hasta: (n) => `até ${n} anos`, tarifaNino: "Tarifa infantil", si: "Sim", no: "Não" },
  fr: { label: "Âge autorisé", rango: (a, b) => `${a} à ${b} ans`, exacta: (n) => `${n} ans`, desde: (n) => `à partir de ${n} ans`, hasta: (n) => `jusqu’à ${n} ans`, tarifaNino: "Tarif enfant", si: "Oui", no: "Non" },
  de: { label: "Zulässiges Alter", rango: (a, b) => `${a} bis ${b} Jahre`, exacta: (n) => `${n} Jahre`, desde: (n) => `ab ${n} Jahren`, hasta: (n) => `bis ${n} Jahre`, tarifaNino: "Kindertarif", si: "Ja", no: "Nein" },
  it: { label: "Età consentita", rango: (a, b) => `${a}–${b} anni`, exacta: (n) => `${n} anni`, desde: (n) => `da ${n} anni`, hasta: (n) => `fino a ${n} anni`, tarifaNino: "Tariffa bambini", si: "Sì", no: "No" },
};
const copia = (lang: string): Copy => COPY[lang as FichaLang] ?? COPY.es;

/** «8 a 9 años»; una sola edad se dice «9 años». */
// REQ-11775
export const rangoEdad = (from: number, to: number, lang: string): string => (from === to ? copia(lang).exacta(from) : copia(lang).rango(from, to));

/** Etiqueta y valor de la edad permitida («Edad permitida», «18 a 50 años»); null si el proveedor no la limita. */
// REQ-11775
export function edadPermitidaTexto(e: EdadPermitida | null | undefined, lang: string): { label: string; value: string } | null {
  if (!e || (e.min === null && e.max === null)) return null;
  const c = copia(lang);
  return { label: c.label, value: e.min !== null && e.max !== null ? c.rango(e.min, e.max) : e.min !== null ? c.desde(e.min) : c.hasta(e.max!) };
}

/** Respuesta de «¿Pueden ir niños?» cuando hay edad permitida; null sin ella (sigue la respuesta por tarifa). */
// REQ-11775
export function respuestaNinos(e: EdadPermitida | null | undefined, ages: FichaKeyFacts["ages"], lang: string): string | null {
  const t = edadPermitidaTexto(e, lang);
  if (!t) return null;
  const c = copia(lang);
  return `${(e!.min ?? 0) >= 18 ? c.no : c.si}. ${t.label}: ${t.value}.${ages ? ` ${c.tarifaNino}: ${rangoEdad(ages.childFrom, ages.childTo, lang)}.` : ""}`;
}
