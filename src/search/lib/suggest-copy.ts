/**
 * REQ-294: textos del autocompletado y de cero resultados. Puro. El copy solo promete lo que existe en producción:
 * buscar, filtrar por destino o tipo de actividad, y escribir por WhatsApp. Nada de «gratis», tiempos de respuesta,
 * disponibilidad ni precios. Los seis idiomas del sitio (REQ-11820); otro cae a inglés.
 */

export const WHATSAPP_NUMBER = "5215536490320"; // +52 1 55 3649 0320
export const WHATSAPP_DISPLAY = "+52 1 55 3649 0320";

type Copy = {
  destinations: string; attractions: string; activities: string; tours: string; categories: string; guides: string; /** REQ-11826 */ transport: string;
  didYouMean: string; showingFor: string; youSearched: string;
  noResultsFor: string; tryWithout: string; seeAll: string; showingInstead: string;
  popular: string; activityTypes: string; whatsappTitle: string; whatsappCta: string; whatsappText: string;
  tourCount1: string; tourCountN: string; listLabel: string;
  /** REQ-11820 */ viewAll: string; suggestionCount: string; clear: string;
};

const es: Copy = {
  destinations: "Destinos", attractions: "Atracciones", activities: "Actividades", tours: "Tours y viajes", categories: "Tipos de actividad", guides: "Guías de viaje", transport: "Transporte turístico",
  didYouMean: "¿Quisiste decir…?", showingFor: "Mostrando resultados de «{q}»", youSearched: "Buscaste «{q}»",
  noResultsFor: "No encontramos resultados para «{q}»", tryWithout: "Prueba con menos palabras", seeAll: "Ver resultados", showingInstead: "No había resultados para «{q}». Te mostramos «{alt}».",
  popular: "Destinos populares", activityTypes: "Tipos de actividad", whatsappTitle: "¿No lo encuentras?", whatsappCta: "Escríbenos por WhatsApp",
  whatsappText: "Hola Travel Puzzle, busqué «{q}» en el sitio y no encontré lo que quería.",
  tourCount1: "1 tour", tourCountN: "{n} tours", listLabel: "Sugerencias de búsqueda",
  viewAll: "Ver todos los resultados de «{q}»", suggestionCount: "Sugerencias: {n}", clear: "Borrar búsqueda",
};
const en: Copy = {
  destinations: "Destinations", attractions: "Attractions", activities: "Activities", tours: "Tours and trips", categories: "Activity types", guides: "Travel guides", transport: "Sightseeing transport",
  didYouMean: "Did you mean…?", showingFor: "Showing results for “{q}”", youSearched: "You searched “{q}”",
  noResultsFor: "No results for “{q}”", tryWithout: "Try fewer words", seeAll: "See results", showingInstead: "There were no results for “{q}”. Showing “{alt}”.",
  popular: "Popular destinations", activityTypes: "Activity types", whatsappTitle: "Can’t find it?", whatsappCta: "Message us on WhatsApp",
  whatsappText: "Hi Travel Puzzle, I searched “{q}” on the site and couldn’t find what I wanted.",
  tourCount1: "1 tour", tourCountN: "{n} tours", listLabel: "Search suggestions",
  viewAll: "See all results for “{q}”", suggestionCount: "Suggestions: {n}", clear: "Clear search",
};
const pt: Copy = {
  destinations: "Destinos", attractions: "Atrações", activities: "Atividades", tours: "Passeios e viagens", categories: "Tipos de atividade", guides: "Guias de viagem", transport: "Transporte turístico",
  didYouMean: "Você quis dizer…?", showingFor: "Mostrando resultados para “{q}”", youSearched: "Você buscou “{q}”",
  noResultsFor: "Não encontramos resultados para “{q}”", tryWithout: "Tente com menos palavras", seeAll: "Ver resultados", showingInstead: "Não havia resultados para “{q}”. Mostramos “{alt}”.",
  popular: "Destinos populares", activityTypes: "Tipos de atividade", whatsappTitle: "Não encontrou?", whatsappCta: "Escreva para nós no WhatsApp",
  whatsappText: "Olá Travel Puzzle, busquei “{q}” no site e não encontrei o que queria.",
  tourCount1: "1 passeio", tourCountN: "{n} passeios", listLabel: "Sugestões de busca",
  viewAll: "Ver todos os resultados para “{q}”", suggestionCount: "Sugestões: {n}", clear: "Limpar busca",
};
const fr: Copy = {
  destinations: "Destinations", attractions: "Attractions", activities: "Activités", tours: "Visites et voyages", categories: "Types d’activité", guides: "Guides de voyage", transport: "Transport touristique",
  didYouMean: "Vouliez-vous dire… ?", showingFor: "Résultats pour « {q} »", youSearched: "Vous avez cherché « {q} »",
  noResultsFor: "Aucun résultat pour « {q} »", tryWithout: "Essayez avec moins de mots", seeAll: "Voir les résultats", showingInstead: "Aucun résultat pour « {q} ». Voici « {alt} ».",
  popular: "Destinations populaires", activityTypes: "Types d’activité", whatsappTitle: "Vous ne trouvez pas ?", whatsappCta: "Écrivez-nous sur WhatsApp",
  whatsappText: "Bonjour Travel Puzzle, j’ai cherché « {q} » sur le site et je n’ai pas trouvé ce que je voulais.",
  tourCount1: "1 visite", tourCountN: "{n} visites", listLabel: "Suggestions de recherche",
  viewAll: "Voir tous les résultats pour « {q} »", suggestionCount: "Suggestions : {n}", clear: "Effacer la recherche",
};
const de: Copy = {
  destinations: "Reiseziele", attractions: "Sehenswürdigkeiten", activities: "Aktivitäten", tours: "Touren und Reisen", categories: "Aktivitätsarten", guides: "Reiseführer", transport: "Touristische Verkehrsmittel",
  didYouMean: "Meinten Sie…?", showingFor: "Ergebnisse für „{q}“", youSearched: "Sie suchten „{q}“",
  noResultsFor: "Keine Ergebnisse für „{q}“", tryWithout: "Versuchen Sie es mit weniger Wörtern", seeAll: "Ergebnisse ansehen", showingInstead: "Keine Ergebnisse für „{q}“. Wir zeigen „{alt}“.",
  popular: "Beliebte Reiseziele", activityTypes: "Aktivitätsarten", whatsappTitle: "Nicht gefunden?", whatsappCta: "Schreiben Sie uns auf WhatsApp",
  whatsappText: "Hallo Travel Puzzle, ich habe auf der Website nach „{q}“ gesucht und nicht gefunden, was ich wollte.",
  tourCount1: "1 Tour", tourCountN: "{n} Touren", listLabel: "Suchvorschläge",
  viewAll: "Alle Ergebnisse für „{q}“ ansehen", suggestionCount: "Vorschläge: {n}", clear: "Suche löschen",
};
const it: Copy = {
  destinations: "Destinazioni", attractions: "Attrazioni", activities: "Attività", tours: "Tour e viaggi", categories: "Tipi di attività", guides: "Guide di viaggio", transport: "Trasporto turistico",
  didYouMean: "Forse cercavi…?", showingFor: "Risultati per “{q}”", youSearched: "Hai cercato “{q}”",
  noResultsFor: "Nessun risultato per “{q}”", tryWithout: "Prova con meno parole", seeAll: "Vedi risultati", showingInstead: "Nessun risultato per “{q}”. Ti mostriamo “{alt}”.",
  popular: "Destinazioni popolari", activityTypes: "Tipi di attività", whatsappTitle: "Non lo trovi?", whatsappCta: "Scrivici su WhatsApp",
  whatsappText: "Ciao Travel Puzzle, ho cercato “{q}” sul sito e non ho trovato quello che volevo.",
  tourCount1: "1 tour", tourCountN: "{n} tour", listLabel: "Suggerimenti di ricerca",
  viewAll: "Vedi tutti i risultati per “{q}”", suggestionCount: "Suggerimenti: {n}", clear: "Cancella ricerca",
};
const COPY: Record<string, Copy> = { es, en, pt, fr, de, it };

// REQ-294
export function suggestCopy(lang: string): Copy {
  return COPY[lang] ?? en;
}

/** Reemplaza {q}, {alt} y {n}. Los números van tal cual (sin Intl: INC-001). */
export const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => (k in v ? String(v[k]) : `{${k}}`));

export const tourCount = (c: Copy, n: number) => (n === 1 ? c.tourCount1 : fill(c.tourCountN, { n }));

// REQ-294
export function whatsappHref(lang: string, q: string): string {
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(fill(suggestCopy(lang).whatsappText, { q: q.slice(0, 80) }))}`;
}

/** Enlaces internos: el destino se busca por nombre (lo filtra REQ-122); el tipo de actividad usa el filtro de /tours. */
export const searchHref = (q: string) => `/tours?search=${encodeURIComponent(q)}`;
export const categoryHref = (id: string) => `/tours?tipo_act=${encodeURIComponent(id)}`;
export const tourHref = (id: string) => `/tours/${encodeURIComponent(id)}`;
