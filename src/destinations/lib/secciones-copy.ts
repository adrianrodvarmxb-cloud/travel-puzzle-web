/** REQ-11735 REQ-11736: textos de las secciones de país y ciudad, en los 6 idiomas. Puro. */
export interface SeccionesCopy {
  circuitos: (city: string) => string;
  circuitosSub: string;
  /** REQ-12463 */ incluyeCircuitos: (total: number, n: number) => string;
  verMas: (n: number) => string;
  verMenos: string;
  ciudades: (country: string) => string;
  destacadas: (country: string) => string;
  masCiudades: (country: string) => string;
}

export const SECCIONES_COPY: Record<string, SeccionesCopy> = {
  es: { circuitos: (c) => `Circuitos de varios días con ${c}`, circuitosSub: "Viajes de 2 días o más que incluyen esta ciudad.", incluyeCircuitos: (t, n) => `De los ${t}, ${n} son circuitos de varios días y van en su propia sección.`, verMas: (n) => `Ver más (${n})`, verMenos: "Ver menos", ciudades: (p) => `Ciudades principales de ${p}`, destacadas: (p) => `Experiencias destacadas en ${p}`, masCiudades: (p) => `Más ciudades de ${p}` },
  en: { circuitos: (c) => `Multi-day tours with ${c}`, circuitosSub: "Trips of 2 days or more that include this city.", incluyeCircuitos: (t, n) => `Of the ${t}, ${n} are multi-day tours, listed in their own section.`, verMas: (n) => `Show more (${n})`, verMenos: "Show less", ciudades: (p) => `Main cities in ${p}`, destacadas: (p) => `Featured experiences in ${p}`, masCiudades: (p) => `More cities in ${p}` },
  pt: { circuitos: (c) => `Circuitos de vários dias com ${c}`, circuitosSub: "Viagens de 2 dias ou mais que incluem esta cidade.", incluyeCircuitos: (t, n) => `Dos ${t}, ${n} são circuitos de vários dias e ficam em uma seção própria.`, verMas: (n) => `Ver mais (${n})`, verMenos: "Ver menos", ciudades: (p) => `Principais cidades: ${p}`, destacadas: (p) => `Experiências em destaque: ${p}`, masCiudades: (p) => `Mais cidades: ${p}` },
  fr: { circuitos: (c) => `Circuits de plusieurs jours avec ${c}`, circuitosSub: "Voyages de 2 jours ou plus qui incluent cette ville.", incluyeCircuitos: (t, n) => `Sur les ${t}, ${n} sont des circuits de plusieurs jours, présentés dans leur propre section.`, verMas: (n) => `Voir plus (${n})`, verMenos: "Voir moins", ciudades: (p) => `Villes principales : ${p}`, destacadas: (p) => `Expériences à la une : ${p}`, masCiudades: (p) => `Autres villes : ${p}` },
  it: { circuitos: (c) => `Tour di più giorni con ${c}`, circuitosSub: "Viaggi di 2 o più giorni che includono questa città.", incluyeCircuitos: (t, n) => `Dei ${t}, ${n} sono tour di più giorni, in una sezione a parte.`, verMas: (n) => `Mostra altro (${n})`, verMenos: "Mostra meno", ciudades: (p) => `Città principali: ${p}`, destacadas: (p) => `Esperienze in evidenza: ${p}`, masCiudades: (p) => `Altre città: ${p}` },
  de: { circuitos: (c) => `Mehrtägige Rundreisen mit ${c}`, circuitosSub: "Reisen ab 2 Tagen, die diese Stadt enthalten.", incluyeCircuitos: (t, n) => `Von den ${t} sind ${n} mehrtägige Rundreisen mit eigenem Abschnitt.`, verMas: (n) => `Mehr anzeigen (${n})`, verMenos: "Weniger anzeigen", ciudades: (p) => `Wichtigste Städte: ${p}`, destacadas: (p) => `Ausgewählte Erlebnisse: ${p}`, masCiudades: (p) => `Weitere Städte: ${p}` },
};

export const seccionesCopy = (lang: string): SeccionesCopy => SECCIONES_COPY[lang] ?? SECCIONES_COPY.en;
