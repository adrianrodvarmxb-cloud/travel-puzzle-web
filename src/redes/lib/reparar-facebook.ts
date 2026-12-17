/**
 * REQ-11466 (INC-038): reparar las publicaciones de Facebook que salieron con la tarjeta del enlace sin imagen. Puro:
 * arma las URL de la Graph API y lee sus respuestas. La raíz (src/redes/reparar-facebook.ts) hace el fetch.
 * Como los referentes (Depurador de contenido compartido → «Volver a extraer»): se vuelve a leer el enlace del post y
 * Facebook actualiza la tarjeta del mismo post; no se borra ni se repite nada.
 */
const graphUrl = (graph: string, path: string) => `https://graph.facebook.com/${graph}/${path}`;
const CAMPOS = "id,created_time,full_picture,attachments{type,unshimmed_url,url}";

export type PostFb = { id: string; creado: string; link: string; conImagen: boolean };

// REQ-11466
export function feedDesdeUrl(c: { pageId: string; graph: string; token: string }, desde: Date): string {
  return `${graphUrl(c.graph, `${c.pageId}/published_posts`)}?fields=${encodeURIComponent(CAMPOS)}&since=${Math.floor(desde.getTime() / 1000)}&limit=100&access_token=${encodeURIComponent(c.token)}`;
}

// REQ-11466
export function postUrl(c: { graph: string; token: string }, id: string): string {
  return `${graphUrl(c.graph, id)}?fields=${encodeURIComponent(CAMPOS)}&access_token=${encodeURIComponent(c.token)}`;
}

/** REQ-11466: el post de la página con su enlace (si es un post de enlace) y si ya trae imagen. */
// REQ-11466
export function leerPost(p: unknown): PostFb | undefined {
  const o = p as { id?: unknown; created_time?: unknown; full_picture?: unknown; attachments?: { data?: { type?: unknown; unshimmed_url?: unknown; url?: unknown }[] } } | null;
  const a = o?.attachments?.data?.[0];
  const link = typeof a?.unshimmed_url === "string" ? a.unshimmed_url : typeof a?.url === "string" ? a.url : "";
  if (typeof o?.id !== "string" || !link || a?.type !== "share") return undefined;
  return { id: o.id, creado: String(o.created_time ?? ""), link, conImagen: typeof o.full_picture === "string" && o.full_picture.length > 0 };
}

/** REQ-11466: posts de enlace hacia el sitio que salieron sin imagen. */
// REQ-11466
export function postsSinImagen(data: unknown, sitio: string): PostFb[] {
  const host = new URL(sitio).host;
  const posts = ((data as { data?: unknown[] } | null)?.data ?? []).map(leerPost).filter((p): p is PostFb => !!p);
  return posts.filter((p) => !p.conImagen && (() => { try { return new URL(p.link).host === host; } catch { return false; } })());
}

/**
 * REQ-11466 (INC-038), plan B con OK del PO: si Facebook no actualiza la tarjeta, el post se vuelve a publicar como foto
 * (misma imagen que Instagram, mismo texto con el enlace) y el post gris se borra. Borrar solo con confirmar=SI.
 */
// REQ-11466
export function borrarPostRequest(c: { graph: string; token: string }, id: string): { url: string; method: "DELETE" } {
  return { url: `${graphUrl(c.graph, id)}?access_token=${encodeURIComponent(c.token)}`, method: "DELETE" };
}

/** REQ-11466: ruta del artículo (/blog/...) del enlace del post, sin parámetros. */
// REQ-11466
export function rutaDelEnlace(link: string, sitio: string): string | undefined {
  try { const u = new URL(link); return u.host === new URL(sitio).host ? u.pathname.replace(/\/+$/, "") : undefined; } catch { return undefined; }
}
