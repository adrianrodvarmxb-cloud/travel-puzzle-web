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
  // REQ-12364: títulos cortados a 60 letras acaban en «13 día».
  const t = (title ?? "").replace(/\s+/g, " ").trim().replace(/\b([2-9]|[1-9]\d+) d[ií]a$/i, "$1 días");
  if (!t) return "";
  const words = t.split(" ");
  const alpha = words.filter((w) => /[a-záéíóúñ]/i.test(w));
  const titleCase = alpha.length >= 3 && alpha.filter(capitalized).length / alpha.length >= 0.8;
  return words
    .map((w, i) => {
      const core = w.replace(/[^\p{L}\p{N}]/gu, "");
      const lower = core.toLowerCase();
      let out = w;
      // REQ-11084: una palabra en MAYÚSCULAS no baja (títulos en mayúsculas o siglas: «CHINA EN SU TOTALIDAD»).
      if (titleCase && i > 0 && CONNECTORS.has(lower) && core === w && /^[A-ZÁÉÍÓÚÑ][a-záéíóúñü]*$/.test(core)) out = lower;
      return out === w ? withAccent(w) : out;
    })
    .join(" ");
}

/** Proveedores cuyo título se muestra tal cual llega (cumplimiento de FREETOUR: título real, sin reescribir). */
const TITLE_AS_IS = new Set(["freetour"]);

/**
 * REQ-11084 · Homologación (PO, 5-12-2026: «extiéndelo todo, debe quedar totalmente homologado»; REQ-10709): la regla D1
 * vale para todo proveedor salvo FREETOUR, en la plantilla única y en la de hoy (H1, `<title>`, JSON-LD y tarjetas leen
 * este mismo valor). Solo en español: conectores y tildes son del español. Puro.
 */
// REQ-11084
export function displayTitle(providerId: string | null | undefined, title: string, lang: string): string {
  const p = (providerId ?? "").trim().toLowerCase();
  if (TITLE_AS_IS.has(p) || lang !== "es") return title;
  return normalizeProviderTitle(title);
}
