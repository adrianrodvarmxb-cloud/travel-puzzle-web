/** REQ-3475…3477: textos de /destinos en los 6 idiomas (pt/fr/it/de desde REQ-11427 REQ-11528). Puro. */
import type { HubContinent } from "./destinos-hub";

const es = {
  searchLabel: "Busca tu destino",
  searchPlaceholder: "Ciudad o país",
  searchCta: "Buscar",
  topTitle: "Los más buscados",
  topSub: "Las ciudades favoritas de los viajeros",
  mapTitle: "Explora el mapa",
  mapSub: "Acerca el mapa y toca una ciudad para ver sus experiencias.",
  contTitle: "Por continente",
  contSub: "Elige un continente y descubre sus países",
  azTitle: "Todos los destinos de la A a la Z",
  azSub: "Todos los países donde tenemos experiencias",
  continents: { "america-norte": "Norteamérica y el Caribe", "america-sur": "Sudamérica", europa: "Europa", asia: "Asia y Medio Oriente", africa: "África", oceania: "Oceanía", otros: "Otros destinos" } as Record<HubContinent, string>,
};
type Copy = typeof es;
const en: Copy = {
  searchLabel: "Find your destination",
  searchPlaceholder: "City or country",
  searchCta: "Search",
  topTitle: "Most searched",
  topSub: "Travelers' favorite cities",
  mapTitle: "Explore the map",
  mapSub: "Zoom in and tap a city to see its experiences.",
  contTitle: "By continent",
  contSub: "Pick a continent and discover its countries",
  azTitle: "All destinations A to Z",
  azSub: "Every country where we have experiences",
  continents: { "america-norte": "North America & Caribbean", "america-sur": "South America", europa: "Europe", asia: "Asia & Middle East", africa: "Africa", oceania: "Oceania", otros: "Other destinations" },
};
// REQ-11427 REQ-11528: pt, fr, it y de con su propia traducción (antes caían al inglés).
const pt: Copy = {
  searchLabel: "Encontre seu destino",
  searchPlaceholder: "Cidade ou país",
  searchCta: "Buscar",
  topTitle: "Os mais buscados",
  topSub: "As cidades favoritas dos viajantes",
  mapTitle: "Explore o mapa",
  mapSub: "Aproxime o mapa e toque em uma cidade para ver suas experiências.",
  contTitle: "Por continente",
  contSub: "Escolha um continente e descubra seus países",
  azTitle: "Todos os destinos de A a Z",
  azSub: "Todos os países onde temos experiências",
  continents: { "america-norte": "América do Norte e Caribe", "america-sur": "América do Sul", europa: "Europa", asia: "Ásia e Oriente Médio", africa: "África", oceania: "Oceania", otros: "Outros destinos" },
};
const fr: Copy = {
  searchLabel: "Trouvez votre destination",
  searchPlaceholder: "Ville ou pays",
  searchCta: "Rechercher",
  topTitle: "Les plus recherchées",
  topSub: "Les villes préférées des voyageurs",
  mapTitle: "Explorez la carte",
  mapSub: "Zoomez et touchez une ville pour voir ses expériences.",
  contTitle: "Par continent",
  contSub: "Choisissez un continent et découvrez ses pays",
  azTitle: "Toutes les destinations de A à Z",
  azSub: "Tous les pays où nous proposons des expériences",
  continents: { "america-norte": "Amérique du Nord et Caraïbes", "america-sur": "Amérique du Sud", europa: "Europe", asia: "Asie et Moyen-Orient", africa: "Afrique", oceania: "Océanie", otros: "Autres destinations" },
};
const it: Copy = {
  searchLabel: "Trova la tua destinazione",
  searchPlaceholder: "Città o paese",
  searchCta: "Cerca",
  topTitle: "Le più cercate",
  topSub: "Le città preferite dai viaggiatori",
  mapTitle: "Esplora la mappa",
  mapSub: "Ingrandisci la mappa e tocca una città per vedere le sue esperienze.",
  contTitle: "Per continente",
  contSub: "Scegli un continente e scopri i suoi paesi",
  azTitle: "Tutte le destinazioni dalla A alla Z",
  azSub: "Tutti i paesi in cui abbiamo esperienze",
  continents: { "america-norte": "Nord America e Caraibi", "america-sur": "Sud America", europa: "Europa", asia: "Asia e Medio Oriente", africa: "Africa", oceania: "Oceania", otros: "Altre destinazioni" },
};
const de: Copy = {
  searchLabel: "Finden Sie Ihr Reiseziel",
  searchPlaceholder: "Stadt oder Land",
  searchCta: "Suchen",
  topTitle: "Am meisten gesucht",
  topSub: "Die Lieblingsstädte der Reisenden",
  mapTitle: "Karte erkunden",
  mapSub: "Zoomen Sie hinein und tippen Sie auf eine Stadt, um ihre Erlebnisse zu sehen.",
  contTitle: "Nach Kontinent",
  contSub: "Wählen Sie einen Kontinent und entdecken Sie seine Länder",
  azTitle: "Alle Reiseziele von A bis Z",
  azSub: "Alle Länder, in denen wir Erlebnisse anbieten",
  continents: { "america-norte": "Nordamerika und Karibik", "america-sur": "Südamerika", europa: "Europa", asia: "Asien und Naher Osten", africa: "Afrika", oceania: "Ozeanien", otros: "Weitere Reiseziele" },
};
const BY_LANG: Record<string, Copy> = { es, en, pt, fr, it, de };
// REQ-11427 REQ-11528
export const destinosHubCopy = (lang: string): Copy => BY_LANG[lang] ?? en;
/** Ancla de cada continente (chips del buscador → pestaña y lista A–Z). */
export const continentAnchor = (c: HubContinent) => `continente-${c}`;
