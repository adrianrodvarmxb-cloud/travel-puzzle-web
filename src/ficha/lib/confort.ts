/**
 * REQ-12302 (extiende REQ-424): nivel de confort de una opción según el hotel que declara su nombre. Puro.
 * Equivalencia aprobada por Adri (23-12-2026); los nombres de los niveles son los de la taxonomía firmada.
 * Sin categoría declarada o con dos niveles distintos, null: no se adivina.
 */
const NIVELES = {
  basico: { es: "Básico", en: "Basic", pt: "Básico", fr: "Basique", de: "Basis", it: "Base" },
  esencial: { es: "Esencial", en: "Essential", pt: "Essencial", fr: "Essentiel", de: "Essenziell", it: "Essenziale" },
  confort: { es: "Confort", en: "Comfort", pt: "Conforto", fr: "Confort", de: "Komfort", it: "Comfort" },
  premium: { es: "Premium", en: "Premium", pt: "Premium", fr: "Premium", de: "Premium", it: "Premium" },
} as const;
export type Confort = keyof typeof NIVELES;

const FRASE: Record<string, (n: string) => string> = {
  es: (n) => `Nivel ${n}`, en: (n) => `${n} level`, pt: (n) => `Nível ${n}`, fr: (n) => `Niveau ${n}`, de: (n) => `Niveau ${n}`, it: (n) => `Livello ${n}`,
};

const ESTRELLA = "\\s*(?:\\*|★|estrellas)";
const estrellas = (n: string) => new RegExp(`(?<!\\d)${n}${ESTRELLA}`, "i");

// REQ-12302
export function confortDeOpcion(nombre: string): Confort | null {
  // La extensión opcional no dice nada del hotel del programa.
  let t = nombre.split(/\+\s*(?:pre|post)?extensi[oó]n/i)[0];
  const hotel = /\bhotel(es)?\b/i.test(t);
  if (/\d\s*(?:,|o|y|-|–)\s*\d\s*(?:\*|★|estrellas)/i.test(t)) return null; // «3, 4 o 5 estrellas»
  const hay = new Set<Confort>();
  if (hotel && /turista superior/i.test(t)) { hay.add("esencial"); t = t.replace(/turista superior/gi, ""); }
  if (estrellas("5").test(t) || (hotel && /\b(gran lujo|lujo|deluxe|luxury)\b/i.test(t))) hay.add("premium");
  if (estrellas("4").test(t) || (hotel && /\b(primera|superior|first class)\b/i.test(t))) hay.add("confort");
  if (estrellas("3").test(t) || (hotel && /\b(turista|tourist)\b/i.test(t))) hay.add("esencial");
  if (estrellas("[12]").test(t) || /\b(hostal|casa de hu[eé]spedes)\b/i.test(t)) hay.add("basico");
  return hay.size === 1 ? [...hay][0] : null;
}

// REQ-12302
export function etiquetaConfort(nombre: string, lang: string): string | null {
  const nivel = confortDeOpcion(nombre);
  if (!nivel) return null;
  const l = (lang in FRASE ? lang : "en") as keyof typeof NIVELES.basico;
  return FRASE[l](NIVELES[nivel][l]);
}
