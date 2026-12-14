/**
 * REQ-11434 (cita REQ-10598): la temporada del bloque 5 «Datos clave» desde los meses en que opera el proveedor
 * (Tangol `ListMonths`, columna `seasonMonths` de la 0046). Como la ficha de Tangol («Temporada: Julio - Mayo») y la de
 * Civitatis («Disponible de noviembre a marzo»): 12 meses → «Todo el año»; meses seguidos (aunque crucen de año) →
 * «De noviembre a marzo»; un mes → «Diciembre»; meses sueltos → «Enero, marzo y mayo». Sin meses → null (la fila no
 * sale; nada inventado). Nombres fijos por idioma, sin `Intl` (INC-001). Pura.
 */
import type { FichaLang } from "./model";

const MESES: Record<FichaLang, string[]> = {
  es: ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"],
  en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
  pt: ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"],
  fr: ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"],
  de: ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"],
  it: ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"],
};

interface Copy { all: string; range: (a: string, b: string) => string; and: string }
const COPY: Record<FichaLang, Copy> = {
  es: { all: "Todo el año", range: (a, b) => `De ${a} a ${b}`, and: "y" },
  en: { all: "All year round", range: (a, b) => `${a} to ${b}`, and: "and" },
  pt: { all: "O ano todo", range: (a, b) => `De ${a} a ${b}`, and: "e" },
  fr: { all: "Toute l’année", range: (a, b) => `De ${a} à ${b}`, and: "et" },
  de: { all: "Ganzjährig", range: (a, b) => `${a} bis ${b}`, and: "und" },
  it: { all: "Tutto l’anno", range: (a, b) => `Da ${a} a ${b}`, and: "e" },
};

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Meses válidos (1–12), sin repetir y en orden; lo demás se ignora. */
const limpios = (v: unknown): number[] =>
  Array.isArray(v) ? [...new Set(v.filter((m): m is number => Number.isInteger(m) && m >= 1 && m <= 12))].sort((a, b) => a - b) : [];

// REQ-11434
export function seasonLabel(months: unknown, lang: FichaLang): string | null {
  const m = limpios(months);
  if (!m.length) return null;
  const c = COPY[lang] ?? COPY.es;
  const n = MESES[lang] ?? MESES.es;
  if (m.length === 12) return c.all;
  if (m.length === 1) return cap(n[m[0] - 1]);
  // Inicio de un tramo = mes cuyo anterior (circular) no está. Un solo inicio = meses seguidos, aunque crucen de año.
  const set = new Set(m);
  const inicios = m.filter((x) => !set.has(x === 1 ? 12 : x - 1));
  if (inicios.length === 1) {
    const [fin] = m.filter((x) => !set.has(x === 12 ? 1 : x + 1));
    return cap(c.range(n[inicios[0] - 1], n[fin - 1]));
  }
  const nombres = m.map((x) => n[x - 1]);
  return cap(`${nombres.slice(0, -1).join(", ")} ${c.and} ${nombres[nombres.length - 1]}`);
}

/** La columna `seasonMonths` llega como texto JSON («[7,8,9]») o ya como arreglo; lo demás → []. */
// REQ-11434
export function parseSeasonMonths(raw: unknown): number[] {
  if (Array.isArray(raw)) return limpios(raw);
  if (typeof raw !== "string" || !raw.trim()) return [];
  try {
    return limpios(JSON.parse(raw));
  } catch {
    return [];
  }
}
