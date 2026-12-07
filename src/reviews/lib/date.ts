/** REQ-11025: «marzo de 2026» de una reseña. Idioma y zona fijos (UTC): el mismo texto en servidor y navegador (INC-001). */
const LOCALES: Record<string, string> = { en: 'en-US', es: 'es-MX', pt: 'pt-BR', de: 'de-DE', fr: 'fr-FR', it: 'it-IT' };

// REQ-11025
export function reviewMonth(addedAt: string | Date, language: string): string {
  return new Date(addedAt).toLocaleDateString(LOCALES[language] ?? 'en-US', { year: 'numeric', month: 'long', timeZone: 'UTC' });
}
