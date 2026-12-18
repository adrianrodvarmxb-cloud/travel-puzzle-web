/**
 * REQ-11473 · «Visa y requisitos» por país para quien viaja con pasaporte mexicano. Pura (sin I/O).
 * Datos en `visa-pais-datos.json`: un registro por país, reutilizable en viajes de agencia, Tangol y FREETOUR.
 * Fuente principal: SRE, Guía de Viaje; contrastado con la fuente oficial del destino (consulta del 16-12-2026).
 * Cada bloque termina con su fuente, la fecha de consulta y el aviso de verificar antes de viajar (como los referentes).
 * El texto del proveedor, cuando existe, gana: esto solo llena el hueco.
 */
import datos from "./visa-pais-datos.json";
import { countryName } from "@/trips/lib/geo";

interface Fuente { nombre: string; url: string }
interface PaisVisa { visa: string; es: string[]; en: string[]; fuentes: Fuente[] }

const PAISES = (datos as { paises: Record<string, PaisVisa> }).paises;
export const VISA_CONSULTADO = (datos as { consultado: string }).consultado;

/** Nombres que `Intl` no conoce (naciones del Reino Unido, Kosovo). */
const NOMBRES: Record<string, { es: string; en: string }> = {
  SCT: { es: "Escocia", en: "Scotland" },
  NIR: { es: "Irlanda del Norte", en: "Northern Ireland" },
  WLS: { es: "Gales", en: "Wales" },
  XK: { es: "Kosovo", en: "Kosovo" },
};

/** Fuentes que no son de gobierno (prensa, aerolíneas): quedan en los datos, no en la línea visible. */
const NO_OFICIAL = /asharq|visasnews|emirates|mexicana|jordan pass/i;
const SRE = /^SRE\b|Secretar[ií]a de Relaciones Exteriores/i;

type Idioma = "es" | "en";
const idioma = (lang: string): Idioma => (lang === "es" ? "es" : "en");

const MESES_ES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const MESES_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** Fecha fija, sin `Intl` (render determinista, INC-001). */
export function fechaConsulta(iso: string, lang: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return idioma(lang) === "es" ? `${d} de ${MESES_ES[m - 1]} de ${y}` : `${MESES_EN[m - 1]} ${d}, ${y}`;
}

function nombrePais(code: string, lang: Idioma): string {
  return NOMBRES[code]?.[lang] ?? countryName(code, lang);
}

/** Línea de fuente: SRE primero y luego las oficiales del destino, sin repetir ni detalles tras «·». */
export function lineaFuente(fuentes: Fuente[], lang: string): string {
  const l = idioma(lang);
  const nombres: string[] = [];
  const add = (n: string) => { if (n && !nombres.includes(n)) nombres.push(n); };
  if (fuentes.some((f) => SRE.test(f.nombre))) add(l === "es" ? "Secretaría de Relaciones Exteriores (Guía de Viaje)" : "Mexico's Ministry of Foreign Affairs (SRE travel guide)");
  for (const f of fuentes) {
    if (SRE.test(f.nombre) || NO_OFICIAL.test(f.nombre)) continue;
    add(f.nombre.split(" · ")[0].trim());
  }
  const fecha = fechaConsulta(VISA_CONSULTADO, l);
  return l === "es"
    ? `Fuente: ${nombres.join("; ")}. Consultado el ${fecha}. Los requisitos pueden cambiar: verifícalos con la embajada o el consulado del destino antes de viajar. Estos requisitos son para pasaporte mexicano; si viajas con otro pasaporte, consulta la embajada o el consulado del destino.` // REQ-11565
    : `Source: ${nombres.join("; ")}. Checked on ${fecha}. Requirements can change: confirm them with the destination's embassy or consulate before you travel. These requirements are for Mexican passport holders; if you travel on another passport, check with the destination's embassy or consulate.`;
}

/** ¿Hay datos para este país? */
export function tieneVisaPais(code: string | null | undefined): boolean {
  return !!PAISES[(code ?? "").trim().toUpperCase()];
}

/**
 * REQ-11473: renglones de «Visa y requisitos» para los países del viaje (pasaporte mexicano).
 * Un país: sus renglones + la fuente. Varios: cada país con su nombre al frente; si dos países tienen el mismo texto
 * (p. ej. Francia y Bélgica, ambos Schengen), salen juntos una sola vez. Sin datos de ningún país, [].
 * Español para `es`; inglés para los demás idiomas.
 */
export function visaPorPaises(codes: (string | null | undefined)[], lang: string): string[] {
  const l = idioma(lang);
  const uniq = [...new Set(codes.map((c) => (c ?? "").trim().toUpperCase()).filter((c) => PAISES[c]))];
  if (uniq.length === 0) return [];
  const grupos: { codes: string[]; p: PaisVisa }[] = [];
  for (const c of uniq) {
    const p = PAISES[c];
    const g = grupos.find((x) => x.p[l].join("\n") === p[l].join("\n"));
    if (g) g.codes.push(c); else grupos.push({ codes: [c], p });
  }
  const out: string[] = [];
  for (const g of grupos) {
    const lineas = [...g.p[l]];
    if (uniq.length > 1) {
      const y = l === "es" ? " y " : " and ";
      lineas[0] = `${g.codes.map((c) => nombrePais(c, l)).join(y)}: ${lineas[0]}`;
    }
    out.push(...lineas);
  }
  const fuentes = grupos.flatMap((g) => g.p.fuentes);
  out.push(lineaFuente(fuentes, l));
  return out;
}
