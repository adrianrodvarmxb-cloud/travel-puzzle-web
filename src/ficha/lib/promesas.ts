/** Promesas de ficha que los datos del proveedor contradicen (auditoría del 23-12-2026). Puro, para todos los proveedores. */
import type { FichaLang } from "./model";
import type { TaxonomyBlock } from "@/taxonomy/lib/block";

const ENTRE_CIUDADES = /vuelos? (dom[eé]stic|intern[oa]s)|vuelos domésticos|trenes en clase|entre ciudades/i;
// shortcut: solo las ciudades que hoy nombran las listas genéricas de «Incluye»; al entrar otro circuito con listas así, se agrega.
const CIUDADES_EN_LISTAS = ["Beijing", "Shanghai", "Xi'an", "Guilin"];
const ACTIVIDAD = /^\s*(cena|crucero|espect[aá]culo)\b/i;

/** En un programa de una sola ciudad no van traslados entre ciudades ni actividades de otra; de un día, tampoco hoteles. */
// REQ-11964
export function lineasDeUnaCiudad(lines: string[], cities: readonly string[], durationDays: number | null): string[] {
  const propias = [...new Set(cities.map((c) => c.trim().toLowerCase()).filter(Boolean))];
  if (propias.length > 1 || (propias.length === 0 && durationDays !== 1)) return lines;
  const [ciudad = ""] = propias;
  return lines.filter((l) => {
    if (ENTRE_CIUDADES.test(l)) return false;
    if (durationDays === 1 && /^\s*hoteles (con|\d)/i.test(l)) return false;
    return !(ACTIVIDAD.test(l) && CIUDADES_EN_LISTAS.some((c) => l.includes(` en ${c}`) && !ciudad.includes(c.toLowerCase())));
  });
}

/** La línea «extras cuando su nombre los indica» sobra si ningún nombre de opción indica alguno. */
// REQ-11972
export const sinExtrasNoNombrados = (includes: string[], optionNames: readonly string[]): string[] =>
  optionNames.some((n) => /,| con /i.test(n)) ? includes : includes.filter((l) => !/cuando su nombre los indica/i.test(l));

const IDIOMAS: [string, RegExp][] = [
  ["es", /espa[ñn]ol|espanhol|castellano|habla hispana|hispanohablante/i], ["en", /ingl[eéê]s|english/i], ["pt", /portugu/i],
  ["fr", /franc[eéê]s/i], ["it", /italiano/i], ["de", /alem[aá]n|alem[aã]o/i],
];
const LINEA_GUIA = /(?<!\p{L})gu[ií]as?(?!\p{L})/iu;

/** Si «Incluye» dice en qué idioma es el guía, ese manda sobre la lista general del proveedor. */
// REQ-11969 REQ-12432
export function idiomasSegunIncluye(languages: string[], includes: readonly string[]): string[] {
  const guia = includes.filter((l) => LINEA_GUIA.test(l)).join("\n");
  const dichos = IDIOMAS.filter(([, re]) => re.test(guia)).map(([code]) => code);
  return dichos.length ? dichos : languages;
}

/** Sin guía en español, la ficha no lleva la etiqueta «En español». */
// REQ-11969 REQ-12432
export const sinGuiaEnEspanol = (t: TaxonomyBlock, languages: readonly string[]): TaxonomyBlock =>
  languages.length === 0 || languages.some((l) => l === "es" || /espa/i.test(l)) ? t : { ...t, atributos: t.atributos.filter((a) => a.slug !== "idioma-es") };

/** Títulos del proveedor que prometen un punto de recogida que su propio texto desmiente. */
const TITULOS: Record<string, Partial<Record<FichaLang, string>>> = {
  "transfer-hotel-de-ilha-grande-a-aeropuerto-de-rio-de-janeiro": {
    es: "Transfer desde el muelle de Abraão (Ilha Grande) al aeropuerto de Río de Janeiro",
    en: "Transfer from Abraão pier (Ilha Grande) to Rio de Janeiro airport",
    pt: "Transfer do cais do Abraão (Ilha Grande) ao aeroporto do Rio de Janeiro",
    fr: "Transfert depuis le quai d'Abraão (Ilha Grande) vers l'aéroport de Rio de Janeiro",
    de: "Transfer vom Anleger Abraão (Ilha Grande) zum Flughafen Rio de Janeiro",
    it: "Transfer dal molo di Abraão (Ilha Grande) all'aeroporto di Rio de Janeiro",
  },
};
// REQ-11970
export const tituloCorregido = (slug: string | null, lang: FichaLang, title: string): string => TITULOS[slug ?? ""]?.[lang] ?? title;

/** Opciones que se verían iguales toman el nombre de servicio del proveedor, el mismo que muestra Reservar. */
// REQ-11971
export function nombresDeOpciones<T extends { id: string; name: string }>(options: T[], descriptions: ReadonlyMap<string, string | null>): T[] {
  const veces = new Map<string, number>();
  for (const o of options) veces.set(o.name, (veces.get(o.name) ?? 0) + 1);
  return options.map((o) => ((veces.get(o.name) ?? 0) > 1 && descriptions.get(o.id) ? { ...o, name: descriptions.get(o.id) as string } : o));
}

const NOTA_ENTRADAS: Record<FichaLang, (l: string) => string> = {
  es: (l) => `Entradas: el operador solo anuncia esta: «${l}» Antes de reservar, pregúntale a Mila si otro lugar de la lista cobra aparte.`,
  en: (l) => `Tickets: the operator only advertises this one: «${l}» Before booking, ask Mila whether another place on the list charges separately.`,
  pt: (l) => `Ingressos: o operador só anuncia este: «${l}» Antes de reservar, pergunte à Mila se outro lugar da lista cobra à parte.`,
  fr: (l) => `Billets : l'opérateur n'annonce que celui-ci : «${l}» Avant de réserver, demandez à Mila si un autre lieu de la liste est payant.`,
  de: (l) => `Eintritte: Der Veranstalter nennt nur diesen: «${l}» Fragen Sie Mila vor der Buchung, ob ein anderer Ort der Liste extra kostet.`,
  it: (l) => `Biglietti: l'operatore annuncia solo questo: «${l}» Prima di prenotare, chiedi a Mila se un altro luogo della lista si paga a parte.`,
};
// REQ-11974
export function notaEntradas(includes: readonly string[], lang: FichaLang): string | null {
  const line = includes.find((l) => /entrada.*incluid|admission.*included|ticket.*included/i.test(l));
  return line ? NOTA_ENTRADAS[lang](line.replace(/^[\s•\-]+/, "").replace(/\s+/g, " ").trim()) : null;
}

const QUE_VERAS: Record<FichaLang, string> = { es: "Qué verás", en: "What you'll see", pt: "O que você vai ver", fr: "Ce que vous verrez", de: "Das sehen Sie", it: "Cosa vedrai" };
/** En un free tour, «Incluye» del proveedor es la lista de lugares del recorrido. */
// REQ-11975
export const encabezadoIncluye = (freeTour: boolean, lang: FichaLang, incluye: string): string => (freeTour ? QUE_VERAS[lang] : incluye);
