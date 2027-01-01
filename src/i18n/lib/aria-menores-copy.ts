/** REQ-12364: nombres para lector de pantalla que antes salían solo en español. Puro. */
const C = {
  es: { migas: 'Migas de pan', cookies: 'Aviso de cookies', foto: (n: number) => `Ver foto ${n}`, de: 'de' },
  en: { migas: 'Breadcrumbs', cookies: 'Cookie notice', foto: (n: number) => `View photo ${n}`, de: 'of' },
  pt: { migas: 'Trilha de navegação', cookies: 'Aviso de cookies', foto: (n: number) => `Ver foto ${n}`, de: 'de' },
  de: { migas: 'Brotkrümelnavigation', cookies: 'Cookie-Hinweis', foto: (n: number) => `Foto ${n} ansehen`, de: 'von' },
  fr: { migas: 'Fil d’Ariane', cookies: 'Avis sur les cookies', foto: (n: number) => `Voir la photo ${n}`, de: 'sur' },
  it: { migas: 'Percorso di navigazione', cookies: 'Informativa sui cookie', foto: (n: number) => `Vedi la foto ${n}`, de: 'di' },
};
export const ariaMenores = (lang: string) => C[(lang in C ? lang : 'es') as keyof typeof C];
