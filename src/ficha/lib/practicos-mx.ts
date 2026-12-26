/**
 * REQ-11944 · «Datos prácticos desde México»: moneda, diferencia de hora con la CDMX y enchufes del destino de la ficha.
 * Puro. Datos propios en `practicos-mx-datos.json` (CLDR y tabla de enchufes con datos de IEC): nada de proveedores.
 * La visa ya vive en «Antes de ir» (REQ-11473) y no se repite. Solo es/en; destino en México, sin bloque.
 */
import datos from "./practicos-mx-datos.json";
import { zonaDeDestino } from "@/acompanamiento/lib/zona";

interface Pais { moneda?: { codigo: string; es: string; en: string }; enchufes?: string; zona?: string }
const D = datos as { consultado: string; fuentes: { nombre: string; url: string }[]; paises: Record<string, Pais> };
export const FUENTES_PRACTICOS = D.fuentes;

/** Minutos adelantados a UTC; fechas fijas para que el render sea determinista (INC-001). */
function desfase(zona: string, iso: string): number {
  const t = new Intl.DateTimeFormat("en-US", { timeZone: zona, timeZoneName: "longOffset" }).formatToParts(new Date(iso)).find((p) => p.type === "timeZoneName")!.value;
  const m = t.match(/([+-])(\d\d):(\d\d)/);
  return m ? (m[1] === "-" ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3])) : 0;
}

function hora(zona: string, en: boolean): string {
  const [a, b] = ["2027-01-15T12:00:00Z", "2027-07-15T12:00:00Z"].map((d) => (desfase(zona, d) - desfase("America/Mexico_City", d)) / 60);
  const n = (h: number) => String(Math.abs(h)).replace(".", en ? "." : ",");
  const frase = (h: number) => h === 0 ? (en ? "the same time as Mexico City" : "la misma hora que en la CDMX")
    : en ? `${n(h)} h ${h > 0 ? "ahead of" : "behind"} Mexico City` : `${n(h)} h ${h > 0 ? "más" : "menos"} que en la CDMX`;
  if (a === b) return frase(a);
  return en ? `${frase(a)} in January and ${frase(b)} in July` : `${frase(a)} en enero y ${frase(b)} en julio`;
}

export function practicosMx(pais: string, ciudad: string | null, lang: string) {
  const code = pais.trim().toUpperCase();
  const p = D.paises[code];
  if (!p || code === "MX" || (lang !== "es" && lang !== "en")) return null;
  const en = lang === "en";
  const zona = zonaDeDestino(code, ciudad) ?? p.zona;
  const datosPais = [
    p.moneda && { etiqueta: en ? "Currency" : "Moneda", valor: `${p.moneda[lang]} (${p.moneda.codigo})` },
    zona && { etiqueta: en ? "Time" : "Hora", valor: hora(zona, en) },
    p.enchufes && { etiqueta: en ? "Plugs" : "Enchufes", valor: `${en ? "Type" : "Tipo"} ${p.enchufes}. ${en ? "Mexico uses A and B" : "En México se usan A y B"}.` },
  ].filter((x): x is { etiqueta: string; valor: string } => !!x);
  return datosPais.length ? { heading: en ? "Practical information from Mexico" : "Datos prácticos desde México", datos: datosPais, fuente: en ? "Sources" : "Fuentes" } : null;
}
