/**
 * REQ-11608 (Adri, tarjeta 18-12-2026 18:02 UTC: «Sí, búsqueda primero»): regla del título para Google de lo que
 * publica el sitio (blog diario y lo que siga): la frase buscada al inicio, 60 caracteres o menos, sin pregunta y con año.
 * Puro; lo usan los validadores.
 */
export const TITULO_BUSQUEDA_MAX = 60;

// REQ-11608
export function tituloBusquedaProblems(t: string | undefined, lang = "es"): string[] {
  const tag = lang === "es" ? "" : ` (${lang})`;
  if (!t?.trim()) return [`falta seoTitle${tag} (título para Google con la búsqueda primero, ≤ ${TITULO_BUSQUEDA_MAX} y con año)`];
  const out: string[] = [];
  if (t.length > TITULO_BUSQUEDA_MAX) out.push(`seoTitle${tag} pasa de ${TITULO_BUSQUEDA_MAX} caracteres (${t.length})`);
  if (/^[¿?]/.test(t.trim())) out.push(`seoTitle${tag} no empieza con pregunta: la búsqueda va primero`);
  if (!/\b20\d\d\b/.test(t)) out.push(`seoTitle${tag} debe llevar el año`);
  return out;
}
