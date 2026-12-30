/**
 * REQ-11967, REQ-11968: el precio grande es el menor de las opciones; si las demás cuestan más, se dice a qué
 * condición corresponde (tamaño del grupo o temporada), leída del nombre de la opción. Vale para cualquier proveedor.
 */
export type Condicion = { viajeros: string } | { estacion: "verano" | "invierno"; anio: string };

// REQ-11967, REQ-11968
export function condicionDelDesde(options: { name?: unknown; adult?: unknown }[], desde: number): Condicion | null {
  if (!options.some((o) => typeof o.adult === "number" && o.adult > desde)) return null;
  const barata = options.filter((o) => o.adult === desde).map((o) => String(o.name ?? ""));
  if (barata.length !== 1) return null;
  // La temporada va primero: «1 a 2 personas» se repite en ambas y no es lo que abarata.
  const t = /(verano|invierno) (\d{4}(?:-\d{2})?)/i.exec(barata[0]);
  if (t) return { estacion: t[1].toLowerCase() as "verano" | "invierno", anio: t[2] };
  const g = /(\d+)(?: a (\d+))? (?:viajeros|personas)/i.exec(barata[0]);
  return g ? { viajeros: g[2] ? `${g[1]}–${g[2]}` : g[1] } : null;
}

// UX-72: la línea se lee como etiqueta del precio grande que va debajo.
const TEXTO: Record<string, { grupo: (n: string) => string; temporada: (e: "verano" | "invierno", a: string) => string }> = {
  es: { grupo: (n) => `Precio más bajo, en grupo de ${n} personas:`, temporada: (e, a) => `Precio más bajo, en ${e} ${a}:` },
  en: { grupo: (n) => `Lowest price, for a group of ${n}:`, temporada: (e, a) => `Lowest price, in ${e === "verano" ? "summer" : "winter"} ${a}:` },
  pt: { grupo: (n) => `Preço mais baixo, em grupo de ${n} pessoas:`, temporada: (e, a) => `Preço mais baixo, no ${e === "verano" ? "verão" : "inverno"} ${a}:` },
  fr: { grupo: (n) => `Prix le plus bas, pour un groupe de ${n} :`, temporada: (e, a) => `Prix le plus bas, en ${e === "verano" ? "été" : "hiver"} ${a} :` },
  de: { grupo: (n) => `Niedrigster Preis, bei ${n} Personen:`, temporada: (e, a) => `Niedrigster Preis, im ${e === "verano" ? "Sommer" : "Winter"} ${a}:` },
  it: { grupo: (n) => `Prezzo più basso, per un gruppo di ${n}:`, temporada: (e, a) => `Prezzo più basso, in ${e === "verano" ? "estate" : "inverno"} ${a}:` },
};

// REQ-11963, UX-72: sin precio se dice qué sigue.
export const TEXTO_COTIZAR: Record<string, string> = {
  es: "Precio a consultar",
  en: "Price on request",
  pt: "Preço sob consulta",
  fr: "Prix sur demande",
  de: "Preis auf Anfrage",
  it: "Prezzo su richiesta",
};

export function textoCondicion(c: Condicion, lang: string): string {
  const t = TEXTO[lang] ?? TEXTO.en;
  return "viajeros" in c ? t.grupo(c.viajeros) : t.temporada(c.estacion, c.anio);
}
