/** REQ-12361: nombres que antes salían en español o inglés en los 6 idiomas. Puro. */
const C = {
  es: { destinos: 'Destinos', anterior: 'anterior', siguiente: 'siguiente', paginacion: 'Paginación' },
  en: { destinos: 'Destinations', anterior: 'previous', siguiente: 'next', paginacion: 'Pagination' },
  pt: { destinos: 'Destinos', anterior: 'anterior', siguiente: 'próximo', paginacion: 'Paginação' },
  de: { destinos: 'Reiseziele', anterior: 'zurück', siguiente: 'weiter', paginacion: 'Seitennavigation' },
  fr: { destinos: 'Destinations', anterior: 'précédent', siguiente: 'suivant', paginacion: 'Pagination' },
  it: { destinos: 'Destinazioni', anterior: 'precedente', siguiente: 'successivo', paginacion: 'Paginazione' },
};
export const ariaCopy = (lang: string) => C[(lang in C ? lang : 'en') as keyof typeof C];
