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

const NO_ES_REGLA = /recom|aconsej|ideal|alcohol|degustacion|consum|gratis|\b(?:pagan|abonan)\b|para la opcion|descuento|tarifa|tirolesa|canoas|(?:tomar|realizar) la cabalgata|snorkel|segway|entradas? de adulto|audioguia/;
const MIN = [
  /edad minima[^0-9]{0,60}(\d{1,2})\b/g,
  /minimo de edad[^0-9]{0,60}(\d{1,2})\b/g,
  /minimo (\d{1,2}) anos de edad/g,
  /minimo de (\d{1,2}) anos/g, // REQ-11836: «Se requiere un mínimo de 16 años»
  /^ser mayor de (\d{1,2}) anos/g, // REQ-11836
  /no (?:esta |es )?(?:permitid[oa]|apt[oa]) para: (?:ninos )?menores (?:desde|de) (\d{1,2})\b/g, // REQ-11836: Gran Aventura escribe «Menores desde 12 años»
  // REQ-11836: frases de FREETOUR (D1 de producción, 22-12-2026).
  /(?:\bsolo (?:para |se admiten |es para )?(?:adultos \()?|obligatorio ser |(?:tour|recorrido|actividad) es (?:solo )?para (?:adultos )?)mayor(?:es)? de (\d{1,2}) anos/g,
  /^(?:para )?mayores de (\d{1,2}) anos$/g,
  /no (?:es |esta )?(?:adecuad[oa]|permitid[oa]) para(?: ninos)? menores de (\d{1,2})\b/g,
  /menores de (\d{1,2}) anos,? no pueden (?!viajar)/g,
  /no (?:se permiten?|se aceptan?|aceptamos|(?:es |son )?(?:apt[oa]s?|accesibles?))(?: para)?(?: ninos)? (?:[a-z]+ )?menores de (\d{1,2})\b/g,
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
  const texto = htmlToLines(html).join("\n").replace(/:\s*(?:\n\s*|(?=-))(?:-\s?)?/g, ": ");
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

interface Copy { label: string; rango: (a: number, b: number) => string; exacta: (n: number) => string; desde: (n: number) => string; hasta: (n: number) => string; tarifaNino: string; si: string; no: string; noMenores: (n: number) => string; noMayores: (n: number) => string; noFuera: (a: number, b: number) => string }
const COPY: Record<FichaLang, Copy> = {
  es: { label: "Edad permitida", rango: (a, b) => `${a} a ${b} años`, exacta: (n) => `${n} años`, desde: (n) => `desde ${n} años`, hasta: (n) => `hasta ${n} años`, tarifaNino: "Tarifa de niño", si: "Sí", no: "No", noMenores: (n) => `No admite menores de ${n} años.`, noMayores: (n) => `No admite mayores de ${n} años.`, noFuera: (a, b) => `No admite menores de ${a} ni mayores de ${b} años.` },
  en: { label: "Age allowed", rango: (a, b) => `${a} to ${b} years`, exacta: (n) => `${n} years`, desde: (n) => `from ${n} years`, hasta: (n) => `up to ${n} years`, tarifaNino: "Child rate", si: "Yes", no: "No", noMenores: (n) => `Not open to anyone under ${n}.`, noMayores: (n) => `Not open to anyone over ${n}.`, noFuera: (a, b) => `Not open to anyone under ${a} or over ${b}.` },
  pt: { label: "Idade permitida", rango: (a, b) => `${a} a ${b} anos`, exacta: (n) => `${n} anos`, desde: (n) => `a partir de ${n} anos`, hasta: (n) => `até ${n} anos`, tarifaNino: "Tarifa infantil", si: "Sim", no: "Não", noMenores: (n) => `Não aceita menores de ${n} anos.`, noMayores: (n) => `Não aceita maiores de ${n} anos.`, noFuera: (a, b) => `Não aceita menores de ${a} nem maiores de ${b} anos.` },
  fr: { label: "Âge autorisé", rango: (a, b) => `${a} à ${b} ans`, exacta: (n) => `${n} ans`, desde: (n) => `à partir de ${n} ans`, hasta: (n) => `jusqu’à ${n} ans`, tarifaNino: "Tarif enfant", si: "Oui", no: "Non", noMenores: (n) => `Non accessible aux moins de ${n} ans.`, noMayores: (n) => `Non accessible aux plus de ${n} ans.`, noFuera: (a, b) => `Non accessible aux moins de ${a} ans ni aux plus de ${b} ans.` },
  de: { label: "Zulässiges Alter", rango: (a, b) => `${a} bis ${b} Jahre`, exacta: (n) => `${n} Jahre`, desde: (n) => `ab ${n} Jahren`, hasta: (n) => `bis ${n} Jahre`, tarifaNino: "Kindertarif", si: "Ja", no: "Nein", noMenores: (n) => `Nicht für Personen unter ${n} Jahren.`, noMayores: (n) => `Nicht für Personen über ${n} Jahre.`, noFuera: (a, b) => `Nicht für Personen unter ${a} oder über ${b} Jahre.` },
  it: { label: "Età consentita", rango: (a, b) => `${a}–${b} anni`, exacta: (n) => `${n} anni`, desde: (n) => `da ${n} anni`, hasta: (n) => `fino a ${n} anni`, tarifaNino: "Tariffa bambini", si: "Sì", no: "No", noMenores: (n) => `Non ammette minori di ${n} anni.`, noMayores: (n) => `Non ammette maggiori di ${n} anni.`, noFuera: (a, b) => `Non ammette minori di ${a} né maggiori di ${b} anni.` },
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

/** Edad de «Adultos» en el selector (cada categoría dice la suya, como los referentes): con niños, empieza donde acaba su tarifa. */
// REQ-11775
export function edadAdultos(e: EdadPermitida | null | undefined, ages: FichaKeyFacts["ages"], conNinos: boolean, lang: string): string | null {
  const min = conNinos ? (ages ? ages.childTo + 1 : null) : (e?.min ?? null);
  return edadPermitidaTexto({ min, max: e?.max ?? null }, lang)?.value ?? null;
}

/** «No admite menores de 18 ni mayores de 50 años.», bajo el selector; null si el proveedor no la limita. */
// REQ-11775
export function avisoEdad(e: EdadPermitida | null | undefined, lang: string): string | null {
  const c = copia(lang);
  const min = e?.min ?? null, max = e?.max ?? null;
  if (min !== null && max !== null) return c.noFuera(min, max);
  return min !== null ? c.noMenores(min) : max !== null ? c.noMayores(max) : null;
}

const DIA_MS = 86_400_000;
/** «AAAA-MM-DD» n años antes; el 29 de febrero cae en 28 si ese año no lo tiene. */
const aniosAntes = (fecha: string, n: number): string => {
  const y = Number(fecha.slice(0, 4)) - n;
  const bisiesto = new Date(Date.UTC(y, 1, 29)).getUTCMonth() === 1;
  return `${y}-${fecha.slice(5) === "02-29" && !bisiesto ? "02-28" : fecha.slice(5)}`;
};

/** Fechas de nacimiento que cumplen la edad permitida el día del tour: el campo avisa al llenarlo, sin perder lo escrito (guía UX-16, UX-26). */
// REQ-11775
export function nacimientoPermitido(e: EdadPermitida | null | undefined, fecha: string): { min?: string; max?: string } {
  const min = e?.min ?? null, max = e?.max ?? null;
  return {
    ...(min !== null && { max: aniosAntes(fecha, min) }),
    ...(max !== null && { min: new Date(Date.parse(aniosAntes(fecha, max + 1)) + DIA_MS).toISOString().slice(0, 10) }),
  };
}
