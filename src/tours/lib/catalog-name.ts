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
// REQ-11758: empieza con el nombre del menú (REQ-174, sitelinks) y dice qué se encuentra.
const QUE_HAY: Record<string, string> = { es: "tours y excursiones", en: "tours and day trips", pt: "passeios e excursões", fr: "visites et excursions", it: "tour ed escursioni", de: "Touren und Ausflüge" };
export function catalogTitle(lang: string): string {
  return hubTitle(`${catalogName(lang)}${lang === "fr" ? " " : ""}: ${QUE_HAY[lang] ?? QUE_HAY.en}`);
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

/**
 * REQ-11563: description de /tours en Google (Adri, 18-12-2026 14:33 UTC: «encuentra, compara y reserva experiencias […] a
 * tours, excursiones y free tours en todo el mundo con precio final en tu moneda y con un asesor en tu idioma por WhatsApp»),
 * tras comparar con los referentes (/mnt/project-files/seo-2026-12-17/descripcion-tours-referentes.md). Ya no repite la del inicio.
 */
const DESCRIPTION: Record<string, string> = {
  es: "Encuentra, compara y reserva experiencias: tours, excursiones y free tours en todo el mundo, con precio final en tu moneda y asesor en tu idioma por WhatsApp.",
  en: "Find, compare and book experiences: tours, day trips and free tours worldwide, with final prices in your currency and an advisor in your language on WhatsApp.",
  pt: "Encontre, compare e reserve experiências: tours, excursões e free tours no mundo todo, com preço final na sua moeda e assessor no seu idioma pelo WhatsApp.",
  fr: "Trouvez, comparez et réservez des expériences : visites, excursions et free tours partout, prix final dans votre devise et conseiller dans votre langue sur WhatsApp.",
  de: "Erlebnisse finden, vergleichen und buchen: Touren, Ausflüge und Free Tours weltweit, mit Endpreis in Ihrer Währung und Beratung in Ihrer Sprache per WhatsApp.",
  it: "Trova, confronta e prenota esperienze: tour, escursioni e free tour nel mondo, con prezzo finale nella tua valuta e consulente nella tua lingua su WhatsApp.",
};
// REQ-11563
export function catalogDescription(lang: string): string {
  return DESCRIPTION[lang] ?? DESCRIPTION.en;
}
