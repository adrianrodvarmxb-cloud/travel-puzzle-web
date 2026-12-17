/**
 * REQ-11466 (INC-038), plan B con OK del PO: por cada post de enlace sin imagen desde la fecha, publica el mismo texto
 * como foto (lámina 1 de Instagram) y, solo si `borrar` es true, borra el post gris. Si la foto no sale, no borra nada.
 * Recibe fetch, config y la búsqueda del artículo por parámetro.
 */
import { paginaTokenUrl, tokenDePagina, facebookPhotoRequest } from "./lib/api";
import { feedDesdeUrl, postsSinImagen, borrarPostRequest, rutaDelEnlace } from "./lib/reparar-facebook";

type Fetch = (url: string, init?: { method?: string; headers?: Record<string, string>; body?: string }) => Promise<{ ok: boolean; status: number; text: () => Promise<string> }>;
export type Republicacion = { id: string; creado: string; ruta: string; nuevo: string | null; borrado: boolean; detalle: string };

const json = async (r: { ok: boolean; status: number; text: () => Promise<string> }) => {
  const t = await r.text();
  if (!r.ok) throw new Error(`HTTP ${r.status}: ${t.slice(0, 300)}`);
  return JSON.parse(t || "{}") as Record<string, unknown>;
};

// REQ-11466
export async function republicarFacebook(o: { pageId: string; token: string; graph: string; sitio: string; desde: Date; borrar: boolean; seco: boolean; fetch: Fetch; pieza: (ruta: string) => { texto: string; imagen: string } | undefined }): Promise<Republicacion[]> {
  const token = tokenDePagina(await json(await o.fetch(paginaTokenUrl(o))));
  const c = { pageId: o.pageId, graph: o.graph, token };
  const grises = postsSinImagen(await json(await o.fetch(feedDesdeUrl(c, o.desde))), o.sitio);
  const out: Republicacion[] = [];
  // Del más viejo al más nuevo, para que la página quede en el mismo orden.
  for (const p of [...grises].reverse()) {
    const ruta = rutaDelEnlace(p.link, o.sitio) ?? "";
    const pz = o.pieza(ruta);
    if (!pz) { out.push({ id: p.id, creado: p.creado, ruta, nuevo: null, borrado: false, detalle: "no encontré el artículo en el registro; no se toca" }); continue; }
    if (o.seco) { out.push({ id: p.id, creado: p.creado, ruta, nuevo: null, borrado: false, detalle: `en seco: publicaría ${pz.imagen}${o.borrar ? " y borraría el gris" : ""}` }); continue; }
    let nuevo: string | null = null;
    try {
      const r = facebookPhotoRequest(c, pz.texto, pz.imagen);
      // REQ-11466: con la fecha original del post gris (backdated_time de la Graph API), para no salir como nuevo.
      const t = Date.parse(p.creado.replace(/([+-]\d{2})(\d{2})$/, "$1:$2"));
      if (Number.isFinite(t)) { r.form.backdated_time = String(Math.floor(t / 1000)); r.form.backdated_time_granularity = "min"; }
      const j = await json(await o.fetch(r.url, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(r.form).toString() }));
      nuevo = String(j.post_id ?? j.id ?? "");
    } catch (e) { out.push({ id: p.id, creado: p.creado, ruta, nuevo: null, borrado: false, detalle: `la foto no salió (${(e as Error).message.slice(0, 150)}); no se borra el gris` }); continue; }
    let borrado = false;
    let detalle = "foto publicada";
    if (o.borrar) {
      try { const d = borrarPostRequest(c, p.id); await json(await o.fetch(d.url, { method: d.method })); borrado = true; detalle += "; gris borrado"; }
      catch (e) { detalle += `; no se pudo borrar el gris (${(e as Error).message.slice(0, 150)})`; }
    }
    out.push({ id: p.id, creado: p.creado, ruta, nuevo, borrado, detalle });
  }
  return out;
}
