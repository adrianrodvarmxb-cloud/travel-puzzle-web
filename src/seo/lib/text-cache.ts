/** REQ-11042: robots.txt, sitemaps y llms.txt: 1 h en el navegador y renovación en segundo plano (antes sin caché). */
// REQ-11042
export const TEXT_FILE_CACHE = "public, max-age=3600, stale-while-revalidate=86400";
