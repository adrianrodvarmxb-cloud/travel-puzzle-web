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
interface PaisVisa { visa: string; es: string[]; en: string[]; pt: string[]; fr: string[]; it: string[]; de: string[]; fuentes: Fuente[] }

const PAISES = (datos as { paises: Record<string, PaisVisa> }).paises;
export const VISA_CONSULTADO = (datos as { consultado: string }).consultado;

/** Nombres que `Intl` no conoce (naciones del Reino Unido, Kosovo). */
const NOMBRES: Record<string, Record<Idioma, string>> = {
  SCT: { es: "Escocia", en: "Scotland", pt: "Escócia", fr: "Écosse", it: "Scozia", de: "Schottland" },
  NIR: { es: "Irlanda del Norte", en: "Northern Ireland", pt: "Irlanda do Norte", fr: "Irlande du Nord", it: "Irlanda del Nord", de: "Nordirland" },
  WLS: { es: "Gales", en: "Wales", pt: "País de Gales", fr: "Pays de Galles", it: "Galles", de: "Wales" },
  XK: { es: "Kosovo", en: "Kosovo", pt: "Kosovo", fr: "Kosovo", it: "Kosovo", de: "Kosovo" },
};

/** Fuentes que no son de gobierno (prensa, aerolíneas): quedan en los datos, no en la línea visible. */
const NO_OFICIAL = /asharq|visasnews|emirates|mexicana|jordan pass/i;
const SRE = /^SRE\b|Secretar[ií]a de Relaciones Exteriores/i;

// REQ-11768: los seis idiomas del sitio; otro cae en inglés.
type Idioma = "es" | "en" | "pt" | "fr" | "it" | "de";
const idioma = (lang: string): Idioma => (["es", "pt", "fr", "it", "de"].includes(lang) ? (lang as Idioma) : "en");

const MESES: Record<Idioma, string> = {
  es: "enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre",
  en: "January February March April May June July August September October November December",
  pt: "janeiro fevereiro março abril maio junho julho agosto setembro outubro novembro dezembro",
  fr: "janvier février mars avril mai juin juillet août septembre octobre novembre décembre",
  it: "gennaio febbraio marzo aprile maggio giugno luglio agosto settembre ottobre novembre dicembre",
  de: "Januar Februar März April Mai Juni Juli August September Oktober November Dezember",
};
const FECHA: Record<Idioma, (d: number, m: string, y: number) => string> = {
  es: (d, m, y) => `${d} de ${m} de ${y}`,
  en: (d, m, y) => `${m} ${d}, ${y}`,
  pt: (d, m, y) => `${d} de ${m} de ${y}`,
  fr: (d, m, y) => `${d} ${m} ${y}`,
  it: (d, m, y) => `${d} ${m} ${y}`,
  de: (d, m, y) => `${d}. ${m} ${y}`,
};
const Y: Record<Idioma, string> = { es: " y ", en: " and ", pt: " e ", fr: " et ", it: " e ", de: " und " };
const SRE_NOMBRE: Record<Idioma, string> = {
  es: "Secretaría de Relaciones Exteriores (Guía de Viaje)",
  en: "Mexico's Ministry of Foreign Affairs (SRE travel guide)",
  pt: "Secretaria de Relações Exteriores do México (guia de viagem)",
  fr: "Secrétariat des Relations extérieures du Mexique (guide de voyage)",
  it: "Ministero degli Esteri del Messico (guida di viaggio)",
  de: "Außenministerium Mexikos (SRE, Reiseführer)",
};
/** REQ-12362: las fuentes de la UE, en el idioma de la ficha. */
const UE_NOMBRE: Record<Idioma, string> = { es: "Unión Europea", en: "European Union", pt: "União Europeia", fr: "Union européenne", it: "Unione europea", de: "Europäische Union" };
/** REQ-11565: la frase de pasaporte mexicano, sola, para la fuente y para el texto de visa propio de un viaje. */
const PASAPORTE_MX: Record<Idioma, string> = {
  es: "Estos requisitos son para pasaporte mexicano; si viajas con otro pasaporte, consulta la embajada o el consulado del destino.",
  en: "These requirements are for Mexican passport holders; if you travel on another passport, check with the destination's embassy or consulate.",
  pt: "Estes requisitos são para passaporte mexicano; se você viaja com outro passaporte, consulte a embaixada ou o consulado do destino.",
  fr: "Ces conditions concernent le passeport mexicain ; si vous voyagez avec un autre passeport, renseignez-vous auprès de l'ambassade ou du consulat de la destination.",
  it: "Questi requisiti valgono per il passaporto messicano; se viaggi con un altro passaporto, rivolgiti all'ambasciata o al consolato della destinazione.",
  de: "Diese Angaben gelten für mexikanische Reisepässe; mit einem anderen Reisepass wenden Sie sich an die Botschaft oder das Konsulat des Reiseziels.",
};
const AVISO: Record<Idioma, (fuentes: string, fecha: string) => string> = {
  es: (n, f) => `Fuente: ${n}. Consultado el ${f}. Los requisitos pueden cambiar: verifícalos con la embajada o el consulado del destino antes de viajar. ${PASAPORTE_MX.es}`, // REQ-11565
  en: (n, f) => `Source: ${n}. Checked on ${f}. Requirements can change: confirm them with the destination's embassy or consulate before you travel. ${PASAPORTE_MX.en}`,
  pt: (n, f) => `Fonte: ${n}. Consultado em ${f}. Os requisitos podem mudar: confirme com a embaixada ou o consulado do destino antes de viajar. ${PASAPORTE_MX.pt}`,
  fr: (n, f) => `Source : ${n}. Consulté le ${f}. Les conditions peuvent changer : vérifiez-les auprès de l'ambassade ou du consulat de la destination avant de partir. ${PASAPORTE_MX.fr}`,
  it: (n, f) => `Fonte: ${n}. Consultato il ${f}. I requisiti possono cambiare: verificali con l'ambasciata o il consolato della destinazione prima di partire. ${PASAPORTE_MX.it}`,
  de: (n, f) => `Quelle: ${n}. Abgerufen am ${f}. Die Bestimmungen können sich ändern: Prüfen Sie sie vor der Reise bei der Botschaft oder dem Konsulat des Reiseziels. ${PASAPORTE_MX.de}`,
};

/** REQ-11565: renglones de un texto de visa propio más la frase de pasaporte mexicano, si no la dicen ya. */
export function conPasaporteMx(lineas: string[], lang: string): string[] {
  if (lineas.length === 0 || /pasaporte mexicano|mexican passport/i.test(lineas.join(" "))) return lineas;
  return [...lineas, PASAPORTE_MX[idioma(lang)]];
}

/** Fecha fija, sin `Intl` (render determinista, INC-001). */
export function fechaConsulta(iso: string, lang: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  const l = idioma(lang);
  return FECHA[l](d, MESES[l].split(" ")[m - 1], y);
}

function nombrePais(code: string, lang: Idioma): string {
  return NOMBRES[code]?.[lang] ?? countryName(code, lang);
}

/** REQ-12398: «Singapur y Argentina»: los países con requisitos, para el título plegado del carrito. */
export function paisesConVisa(codes: (string | null | undefined)[], lang: string): string {
  const l = idioma(lang);
  const n = [...new Set(codes.map((c) => (c ?? "").trim().toUpperCase()).filter(tieneVisaPais))].map((c) => nombrePais(c, l));
  return n.length < 2 ? n.join("") : `${n.slice(0, -1).join(", ")}${Y[l]}${n[n.length - 1]}`;
}

/** Línea de fuente: SRE primero y luego las oficiales del destino, sin repetir ni detalles tras «·». */
export function lineaFuente(fuentes: Fuente[], lang: string): string {
  const l = idioma(lang);
  const nombres: string[] = [];
  const add = (n: string) => { if (n && !nombres.includes(n)) nombres.push(n); };
  if (fuentes.some((f) => SRE.test(f.nombre))) add(SRE_NOMBRE[l]);
  for (const f of fuentes) {
    if (SRE.test(f.nombre) || NO_OFICIAL.test(f.nombre)) continue;
    add(f.nombre.split(" · ")[0].trim().replace(/^Unión Europea$/, UE_NOMBRE[l]));
  }
  return AVISO[l](nombres.join("; "), fechaConsulta(VISA_CONSULTADO, l));
}

/** ¿Hay datos para este país? */
export function tieneVisaPais(code: string | null | undefined): boolean {
  return !!PAISES[(code ?? "").trim().toUpperCase()];
}

/**
 * REQ-11473: renglones de «Visa y requisitos» para los países del viaje (pasaporte mexicano).
 * Un país: sus renglones + la fuente. Varios: cada país con su nombre al frente; si dos países tienen el mismo texto
 * (p. ej. Francia y Bélgica, ambos Schengen), salen juntos una sola vez. Sin datos de ningún país, [].
 * En el idioma de la página (REQ-11768: es, en, pt, fr, it, de); otro cae en inglés.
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
      lineas[0] = `${g.codes.map((c) => nombrePais(c, l)).join(Y[l])}: ${lineas[0]}`;
    }
    out.push(...lineas);
  }
  const fuentes = grupos.flatMap((g) => g.p.fuentes);
  out.push(lineaFuente(fuentes, l));
  return out;
}
