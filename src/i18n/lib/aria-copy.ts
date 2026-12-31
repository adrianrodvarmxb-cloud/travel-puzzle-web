/** REQ-12361: nombres que antes salían en español o inglés en los 6 idiomas. Puro. */
const C = {
  es: { destinos: 'Destinos', anterior: 'anterior', siguiente: 'siguiente', paginacion: 'Paginación', sinResultados: 'Sin resultados' },
  en: { destinos: 'Destinations', anterior: 'previous', siguiente: 'next', paginacion: 'Pagination', sinResultados: 'No results found' },
  pt: { destinos: 'Destinos', anterior: 'anterior', siguiente: 'próximo', paginacion: 'Paginação', sinResultados: 'Nenhum resultado' },
  de: { destinos: 'Reiseziele', anterior: 'zurück', siguiente: 'weiter', paginacion: 'Seitennavigation', sinResultados: 'Keine Ergebnisse' },
  fr: { destinos: 'Destinations', anterior: 'précédent', siguiente: 'suivant', paginacion: 'Pagination', sinResultados: 'Aucun résultat' },
  it: { destinos: 'Destinazioni', anterior: 'precedente', siguiente: 'successivo', paginacion: 'Paginazione', sinResultados: 'Nessun risultato' },
};
export const ariaCopy = (lang: string) => C[(lang in C ? lang : 'en') as keyof typeof C];
