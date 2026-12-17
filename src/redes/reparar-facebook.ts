/**
 * REQ-11466 (INC-038): raíz con I/O. Busca los posts de la página con la tarjeta del enlace sin imagen desde una fecha,
 * le pide a Facebook que vuelva a leer cada enlace y revisa si la tarjeta ya trae la imagen. Recibe fetch y config por
 * parámetro. Con `seco` solo lista, no pide nada a Facebook.
 */
import { paginaTokenUrl, tokenDePagina, facebookScrapeRequest, imagenDeScrape } from "./lib/api";
import { feedDesdeUrl, postUrl, postsSinImagen, leerPost } from "./lib/reparar-facebook";

type Fetch = (url: string, init?: { method?: string; headers?: Record<string, string>; body?: string }) => Promise<{ ok: boolean; status: number; text: () => Promise<string> }>;
export type Reparacion = { id: string; creado: string; link: string; imagenLeida: string | null; conImagen: boolean; detalle: string };

const json = async (r: { ok: boolean; status: number; text: () => Promise<string> }) => {
  const t = await r.text();
  if (!r.ok) throw new Error(`HTTP ${r.status}: ${t.slice(0, 300)}`);
  return JSON.parse(t || "{}") as Record<string, unknown>;
};

// REQ-11466
export async function repararFacebook(o: { pageId: string; token: string; graph: string; sitio: string; desde: Date; seco: boolean; fetch: Fetch; wait?: (ms: number) => Promise<void> }): Promise<Reparacion[]> {
  const wait = o.wait ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const token = tokenDePagina(await json(await o.fetch(paginaTokenUrl(o))));
  const c = { pageId: o.pageId, graph: o.graph, token };
  const pendientes = postsSinImagen(await json(await o.fetch(feedDesdeUrl(c, o.desde))), o.sitio);
  const out: Reparacion[] = [];
  for (const p of pendientes) {
    if (o.seco) { out.push({ ...p, imagenLeida: null, conImagen: false, detalle: "en seco: sin cambios" }); continue; }
    try {
      const r = facebookScrapeRequest(c, p.link);
      const s = await json(await o.fetch(r.url, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(r.form).toString() }));
      const imagen = imagenDeScrape(s) ?? null;
      await wait(3_000);
      const despues = leerPost(await json(await o.fetch(postUrl(c, p.id))));
      // REQ-11466: si Facebook no ve la imagen, se deja lo que sí leyó (título, URL, tipo) para diagnosticar.
      let leido = imagen ? "" : ` (leyó: ${JSON.stringify({ title: s.title, url: s.url, type: s.type, error: s.error }).slice(0, 300)})`;
      // REQ-11466: y si sin utm sí la ve, el bloqueo es por la URL con utm (robots.txt en caché de Facebook).
      if (!imagen) {
        const sinUtm = p.link.split("?")[0];
        const r2 = facebookScrapeRequest(c, sinUtm);
        const s2 = await json(await o.fetch(r2.url, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(r2.form).toString() })).catch((e: Error) => ({ error: e.message.slice(0, 150) }) as Record<string, unknown>);
        leido += ` (sin utm: ${imagenDeScrape(s2) ? "sí ve la imagen" : JSON.stringify({ title: s2.title, type: s2.type, error: s2.error }).slice(0, 200)})`;
      }
      out.push({ ...p, imagenLeida: imagen, conImagen: !!despues?.conImagen, detalle: imagen ? (despues?.conImagen ? "tarjeta con imagen" : "Facebook ya ve la imagen; la tarjeta del post aún no se actualiza") : `Facebook sigue sin ver la imagen${leido}` });
    } catch (e) {
      out.push({ ...p, imagenLeida: null, conImagen: false, detalle: `falló: ${(e as Error).message.slice(0, 200)}` });
    }
  }
  return out;
}
