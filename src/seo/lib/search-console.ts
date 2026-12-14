/**
 * REQ-11311: archivo de verificación de Google Search Console (propiedad «Prefijo de URL» https://travelpuzzle.com.mx/,
 * cuenta de Travel Puzzle). El token no es secreto: Google lo publica en el sitio. Puro.
 * Google pide que el archivo se quede aunque la verificación ya esté hecha.
 */
export const SEARCH_CONSOLE_FILE = "google2b824819ee73fa00.html";

// REQ-11311
export function searchConsoleFileBody(file = SEARCH_CONSOLE_FILE): string {
  return `google-site-verification: ${file}`;
}
