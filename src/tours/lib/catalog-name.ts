/**
 * Copy genérico del catálogo (decisión del PO, 6 nov 2026): donde «tour/tours» significa «lo que vendemos» se dice
 * «experiencia/experiencias». «Free tour» (tipo de producto) y los títulos reales (FREETOUR C4) no cambian.
 * REQ-174 (G1 firmado, 6 nov 2026: «Experiencias» es el paraguas; «Tours» sigue como formato): la etiqueta del menú, el footer y el H1/title de /tours también dicen «Experiencias»;
 * la URL sigue siendo /tours. Puro.
 */
import { hubTitle } from "@/seo/lib/titles";

const NAME: Record<string, string> = { es: "Experiencias", en: "Experiences", pt: "Experiências", de: "Erlebnisse", fr: "Expériences", it: "Esperienze" };

// REQ-174
export function catalogName(lang: string): string {
  return NAME[lang] ?? NAME.en;
}

// REQ-174: title de /tours = nombre del menú + marca (skill sitelinks-google).
export function catalogTitle(lang: string): string {
  return hubTitle(catalogName(lang));
}

// REQ-173: «1 experiencia» / «N experiencias»; recibe el número ya formateado en el servidor.
// REQ-11427 REQ-11528: en los 6 idiomas (antes pt/fr/it/de decían «experiences»).
const COUNT: Record<string, [string, string]> = {
  es: ["experiencia", "experiencias"], en: ["experience", "experiences"], pt: ["experiência", "experiências"],
  fr: ["expérience", "expériences"], it: ["esperienza", "esperienze"], de: ["Erlebnis", "Erlebnisse"],
};
export function experiencesCount(n: string, lang: string): string {
  const [one, many] = COUNT[lang] ?? COUNT.en;
  return n === "1" ? `1 ${one}` : `${n} ${many}`;
}
