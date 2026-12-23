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

const TEXTO: Record<string, { grupo: (n: string) => string; temporada: (e: "verano" | "invierno", a: string) => string }> = {
  es: { grupo: (n) => `Desde: precio por persona en grupo de ${n} viajeros`, temporada: (e, a) => `Desde: precio de ${e} ${a}` },
  en: { grupo: (n) => `From: price per person for a group of ${n}`, temporada: (e, a) => `From: ${e === "verano" ? "summer" : "winter"} ${a} price` },
  pt: { grupo: (n) => `A partir de: preço por pessoa em grupo de ${n}`, temporada: (e, a) => `A partir de: preço de ${e === "verano" ? "verão" : "inverno"} ${a}` },
  fr: { grupo: (n) => `À partir de : prix par personne pour un groupe de ${n}`, temporada: (e, a) => `À partir de : tarif ${e === "verano" ? "été" : "hiver"} ${a}` },
  de: { grupo: (n) => `Ab: Preis pro Person bei einer Gruppe von ${n}`, temporada: (e, a) => `Ab: Preis ${e === "verano" ? "Sommer" : "Winter"} ${a}` },
  it: { grupo: (n) => `Da: prezzo a persona per un gruppo di ${n}`, temporada: (e, a) => `Da: tariffa ${e === "verano" ? "estate" : "inverno"} ${a}` },
};

export function textoCondicion(c: Condicion, lang: string): string {
  const t = TEXTO[lang] ?? TEXTO.en;
  return "viajeros" in c ? t.grupo(c.viajeros) : t.temporada(c.estacion, c.anio);
}
