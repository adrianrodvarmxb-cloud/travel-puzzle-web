/**
 * REQ-10995 · Pedido de ficha D1 (PO, 30-11-2026): Tangol manda títulos en Mayúsculas Por Palabra y sin tildes
 * («Navegacion Canal Beagle E Isla De Los Lobos»). Se normaliza sin reescribir: los conectores bajan a minúscula
 * (salvo el primero) y se recuperan las tildes de palabras conocidas que llegan sin ella. Un título ya bien escrito no
 * cambia; nombres propios y siglas se conservan. Puro.
 */
// «El» no baja: en Argentina y Chile es parte de nombres de lugar (El Calafate, El Chaltén, El Bolsón).
const CONNECTORS = new Set(["de", "del", "la", "las", "los", "y", "e", "o", "u", "en", "con", "a", "al", "por", "para", "sin", "sobre", "desde", "hasta", "entre", "hacia"]);

/** Palabras frecuentes en títulos de experiencias que el proveedor manda sin tilde → con tilde (minúsculas). */
const ACCENTS: Record<string, string> = {
  navegacion: "navegación", excursion: "excursión", excursiones: "excursiones", dia: "día", dias: "días", panoramico: "panorámico", panoramica: "panorámica",
  turistico: "turístico", turistica: "turística", historico: "histórico", historica: "histórica", clasico: "clásico", clasica: "clásica",
  fotografico: "fotográfico", fotografica: "fotográfica", gastronomico: "gastronómico", gastronomica: "gastronómica", aereo: "aéreo", aerea: "aérea",
  peninsula: "península", catamaran: "catamarán", estacion: "estación", region: "región", teleferico: "teleférico", salon: "salón",
  cañon: "cañón", canon: "cañón", rio: "río", rios: "ríos", ultima: "última", ultimo: "último", arqueologico: "arqueológico", arqueologica: "arqueológica",
  ecologico: "ecológico", ecologica: "ecológica", jardin: "jardín", nautica: "náutica", nautico: "náutico", travesia: "travesía", pinguinos: "pingüinos",
  archipielago: "archipiélago", oceano: "océano", pacifico: "pacífico", atlantico: "atlántico", tucuman: "tucumán", cordoba: "córdoba", parana: "paraná",
  iguazu: "iguazú", peru: "perú", mexico: "méxico", bogota: "bogotá", medellin: "medellín", martin: "martín", paramo: "páramo", volcan: "volcán",
  guia: "guía", botanico: "botánico", botanica: "botánica", teatro: "teatro", basilica: "basílica", cupula: "cúpula", version: "versión",
  tradicion: "tradición", exploracion: "exploración", inmersion: "inmersión", conexion: "conexión", expedicion: "expedición", observacion: "observación",
  avion: "avión", helicoptero: "helicóptero", crucero: "crucero", lineas: "líneas", carpinteria: "carpintería", limon: "limón", cafe: "café",
};

const capitalized = (w: string) => /^[A-ZÁÉÍÓÚÑ]/.test(w);

function withAccent(word: string): string {
  const lower = word.toLowerCase();
  const fixed = ACCENTS[lower];
  if (!fixed || fixed === lower) return word;
  if (word === word.toUpperCase() && word.length > 1) return word; // sigla
  return capitalized(word) ? fixed.charAt(0).toUpperCase() + fixed.slice(1) : fixed;
}

// REQ-10995
export function normalizeProviderTitle(title: string): string {
  const t = (title ?? "").replace(/\s+/g, " ").trim();
  if (!t) return "";
  const words = t.split(" ");
  const alpha = words.filter((w) => /[a-záéíóúñ]/i.test(w));
  const titleCase = alpha.length >= 3 && alpha.filter(capitalized).length / alpha.length >= 0.8;
  return words
    .map((w, i) => {
      const core = w.replace(/[^\p{L}\p{N}]/gu, "");
      const lower = core.toLowerCase();
      let out = w;
      if (titleCase && i > 0 && CONNECTORS.has(lower) && core === w) out = lower;
      return out === w ? withAccent(w) : out;
    })
    .join(" ");
}

/** REQ-10995: el título que se pinta para un proveedor; solo Tangol se normaliza (misma regla que el marcado). Puro. */
export function titleForProvider(title: string, providerId: string | null | undefined): string {
  return (providerId ?? "").trim().toLowerCase() === "tangol" ? normalizeProviderTitle(title) : title;
}
