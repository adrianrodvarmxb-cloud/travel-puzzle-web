/**
 * Raíz con I/O de las redes del día (REQ-1075, REQ-1080, REQ-1081). Recibe todo por parámetro (fetch, config, URL
 * del sitio) y publica red por red: si una falla, las demás siguen; sin bandera o sin tokens, queda «manual».
 */
import type { Post } from "@/blog/lib/schema";
import { decidirPublicacion } from "./lib/tope";
import { SIN_REGISTRO } from "./lib/cierre";
import { postPath } from "@/blog/lib/registry";
import { plainText } from "@/blog/lib/inline";
import { socialPack, socialProblems, utmUrl, type SocialPack } from "./lib/textos";
import { laminaUrl } from "./lib/laminas";
import { laminasYArticuloListos } from "./lib/espera";
import { instagramMediaUrl, mediaPreviaEnInstagram, facebookPostRequest, facebookScrapeRequest, imagenDeScrape, facebookPhotoRequest, paginaTokenUrl, tokenDePagina, instagramChildRequest, instagramCarouselRequest, instagramSingleRequest, instagramPublishRequest, linkedinPostRequest, linkedinImagenInitRequest, imagenDeInit, LI_MULTI, LINKEDIN_USERINFO_URL, autorDeUserinfo, LINKEDIN_ME_URL, autorDeMe, type FormRequest, type RedesConfig, type RedName } from "./lib/api";

type Fetch = (url: string, init?: { method?: string; headers?: Record<string, string>; body?: string | ArrayBuffer }) => Promise<{ ok: boolean; status: number; text: () => Promise<string>; arrayBuffer?: () => Promise<ArrayBuffer>; headers?: { get: (k: string) => string | null } }>;
export type Resultado = { red: RedName; estado: "publicado" | "manual" | "fallo"; detalle: string };

async function sendForm(f: Fetch, r: FormRequest): Promise<Record<string, unknown>> {
  const res = await f(r.url, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(r.form).toString() });
  const txt = await res.text();
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${txt.slice(0, 300)}`);
  return JSON.parse(txt || "{}");
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** REQ-10520 (INC-018): cuánto esperan las redes a que el artículo y las láminas respondan 200 (hasta 60 min). */
export const ESPERA_PUBLICACION = { intentos: 60, pausaMs: 60_000 };

export type Historial = { yaPublicadoEnRed(red: RedName): Promise<boolean>; registrar(red: RedName): Promise<void> };

/** REQ-11907: publicación que no es una entrada del blog (la encuesta), con su texto ya aprobado por el PO y una sola imagen, que sale como foto. */
export interface PiezaSuelta { url: string; titulo: string; resumen: string; imagen: string; alt: string; textos: Record<RedName, string> }
const packSuelto = (s: PiezaSuelta): SocialPack => ({ linkedin: s.textos.linkedin, facebook: s.textos.facebook, instagram: { caption: s.textos.instagram, laminas: [] } });

export async function runRedes(o: ({ post: Post; suelta?: undefined } | { suelta: PiezaSuelta; post?: undefined }) & { siteUrl: string; config: RedesConfig; fetch: Fetch; wait?: (ms: number) => Promise<void>; espera?: { intentos: number; pausaMs: number }; historial?: Historial }): Promise<{ pack: SocialPack; problemas: string[]; resultados: Resultado[]; laminas: string[] }> {
  const site = o.siteUrl.replace(/\/+$/, "");
  const { suelta, post } = o;
  const url = suelta ? suelta.url : `${site}${postPath(post)}`;
  const pack = suelta ? packSuelto(suelta) : socialPack(post, site);
  const problemas = suelta ? [] : socialProblems(pack, post, site);
  const laminas = suelta ? [suelta.imagen] : pack.instagram.laminas.map((_, i) => laminaUrl(post.slug, i + 1, site));
  const titulo = suelta?.titulo ?? post!.title;
  const wait = o.wait ?? sleep;
  const out: Resultado[] = [];
  const bad = (red: RedName) => problemas.filter((p) => p.startsWith(`${red}:`));

  // REQ-1609: antes de tocar cualquier red, el artículo y las láminas deben responder 200 (si no, nada se publica).
  const algunaAuto = [o.config.linkedin, o.config.facebook, o.config.instagram].some((c) => c.mode === "auto");
  // REQ-10520: si aún no responden (el deploy sigue corriendo), se reintenta cada pausa hasta agotar los intentos.
  const comprobar = async () => laminasYArticuloListos(await Promise.all([url, ...laminas].map(async (u) => {
    try { return { url: u, status: (await o.fetch(u, { method: "HEAD" })).status }; } catch { return { url: u, status: null }; }
  })));
  let espera = { listo: true, faltan: [] as string[] };
  if (algunaAuto) {
    const { intentos, pausaMs } = o.espera ?? ESPERA_PUBLICACION;
    for (let i = 1; i <= Math.max(1, intentos); i++) {
      espera = await comprobar();
      if (espera.listo) break;
      if (i < intentos) await wait(pausaMs);
    }
  }

  // REQ-1080: cada red en su propio try; una falla no detiene a las demás.
  const tryRed = async (red: RedName, cfg: RedesConfig[RedName], go: () => Promise<string>) => {
    if (cfg.mode === "manual") return out.push({ red, estado: "manual", detalle: cfg.motivo });
    if (!espera.listo) return out.push({ red, estado: "fallo", detalle: `esperando: aún no responde 200: ${espera.faltan.join(", ")}` });
    if (bad(red).length) return out.push({ red, estado: "fallo", detalle: `no pasa las reglas: ${bad(red).join("; ")}` });
    // REQ-1090: sin historial no se publica (falla cerrada); con historial, no se repite el artículo.
    if (!o.historial) return out.push({ red, estado: "fallo", detalle: "sin registro de publicaciones (REQ-1090); no se publica" });
    try {
      const d = decidirPublicacion({ yaPublicadoEnRed: await o.historial.yaPublicadoEnRed(red) });
      if (!d.publicar) return out.push({ red, estado: "manual", detalle: d.motivo });
    } catch (e) { return out.push({ red, estado: "fallo", detalle: `no se pudo leer el registro: ${(e as Error).message}` }); }
   
    let detalle: string;
    try { detalle = await go(); } catch (e) { return out.push({ red, estado: "fallo", detalle: (e as Error).message }); }
    // REQ-11995: ya salió; si el registro falla, se avisa en vez de decir «fallo» (no republicar).
    try { await o.historial.registrar(red); } catch (e) { detalle += ` · ${SIN_REGISTRO} (${(e as Error).message}); no republicar a mano`; }
    out.push({ red, estado: "publicado", detalle });
  };

  await tryRed("linkedin", o.config.linkedin, async () => {
    const c = o.config.linkedin; if (c.mode !== "auto") return "";
    // REQ-11217: sin página ni ID de perfil, publica en el perfil de quien autorizó el token (lo lee de userinfo).
    let author = c.author;
    if (!author) {
      // Primero OpenID (openid + profile); si la app no lo tiene, r_basicprofile (/v2/me).
      const auth = { headers: { Authorization: `Bearer ${c.token}` } };
      const ui = await o.fetch(LINKEDIN_USERINFO_URL, auth);
      const txt = await ui.text();
      if (ui.ok) author = autorDeUserinfo(JSON.parse(txt || "{}") as Record<string, unknown>);
      else {
        const me = await o.fetch(LINKEDIN_ME_URL, auth);
        const txtMe = await me.text();
        if (!me.ok) throw new Error(`userinfo HTTP ${ui.status}: ${txt.slice(0, 150)} · me HTTP ${me.status}: ${txtMe.slice(0, 150)}`);
        author = autorDeMe(JSON.parse(txtMe || "{}") as Record<string, unknown>);
      }
    }
    // REQ-11442: las láminas del día van como imágenes del post (los posts con imagen alcanzan más que la tarjeta del enlace).
    let imagenes: { id: string; altText: string }[] = [];
    let sinImagenes = "";
    if ((suelta || laminas.length >= LI_MULTI.min) && author) {
      try {
        for (const [i, l] of laminas.entries()) {
          const ini = linkedinImagenInitRequest(c, author);
          const ri = await o.fetch(ini.url, { method: "POST", headers: ini.headers, body: JSON.stringify(ini.json) });
          if (!ri.ok) throw new Error(`imagen ${i + 1}: initializeUpload HTTP ${ri.status}: ${(await ri.text()).slice(0, 200)}`);
          const { uploadUrl, image } = imagenDeInit(JSON.parse((await ri.text()) || "{}") as Record<string, unknown>);
          const g = await o.fetch(l);
          if (!g.ok || !g.arrayBuffer) throw new Error(`imagen ${i + 1}: no pude leer la lámina (${g.status})`);
          const up = await o.fetch(uploadUrl, { method: "PUT", headers: { Authorization: `Bearer ${c.token}`, "Content-Type": "image/jpeg" }, body: await g.arrayBuffer() });
          if (!up.ok) throw new Error(`imagen ${i + 1}: subida HTTP ${up.status}: ${(await up.text()).slice(0, 200)}`);
          const lam = pack.instagram.laminas[i];
          imagenes.push({ id: image, altText: (suelta?.alt ?? (lam?.tipo === "portada" ? lam.titulo : lam?.texto ?? titulo)).slice(0, 120) });
        }
      } catch (e) {
        // REQ-11442: si una imagen falla, el post sale igual, con la tarjeta del enlace (no se pierde el día).
        imagenes = [];
        sinImagenes = ` (sin imágenes: ${(e as Error).message})`;
      }
    }
    const r = linkedinPostRequest({ ...c, author }, pack.linkedin, { url: utmUrl(url, "linkedin"), title: titulo, description: suelta?.resumen ?? post!.summary }, imagenes);
    const res = await o.fetch(r.url, { method: "POST", headers: r.headers, body: JSON.stringify(suelta && imagenes[0] ? { ...r.json, content: { media: imagenes[0] } } : r.json) }); // REQ-11907: una sola imagen
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`);
    return `post ${res.headers?.get("x-restli-id") ?? "creado"}${imagenes.length ? ` con ${imagenes.length} imágenes` : sinImagenes}`;
  });

  await tryRed("facebook", o.config.facebook, async () => {
    const c = o.config.facebook; if (c.mode !== "auto") return "";
    // REQ-1085: Meta rechaza (403 #200) publicar con el token de usuario de sistema; se pide el token de página primero.
    const tp = await o.fetch(paginaTokenUrl(c));
    const pageToken = tokenDePagina(JSON.parse((await tp.text()) || "{}") as Record<string, unknown>);
    // REQ-1513: la revisión de no repetir es el registro (REQ-1090, tryRed); Facebook ya no lee el feed de la página.
    const fc = { ...c, token: pageToken };
    const link = utmUrl(url, "facebook");
    // REQ-11466 (INC-038): Facebook vuelve a leer la página antes de publicar; si no ve la imagen, sale como foto.
    let imagen: string | undefined;
    let porQue = suelta ? "imagen aprobada" : ""; // REQ-11907
    if (!suelta) try {
      const s = await sendForm(o.fetch, facebookScrapeRequest(fc, link));
      imagen = imagenDeScrape(s);
      if (!imagen) porQue = "Facebook no vio la imagen del enlace";
    } catch (e) { porQue = `no se pudo pedir a Facebook que leyera la página: ${(e as Error).message.slice(0, 200)}`; }
    if (imagen) {
      const j = await sendForm(o.fetch, facebookPostRequest(fc, pack.facebook.replace(link, "").trim(), link));
      return `post ${String(j.id ?? "")} (enlace con imagen)`;
    }
    const j = await sendForm(o.fetch, facebookPhotoRequest(fc, pack.facebook, laminas[0]));
    return `post ${String(j.post_id ?? j.id ?? "")} como foto (${porQue})`;
  });

  await tryRed("instagram", o.config.instagram, async () => {
    const c = o.config.instagram; if (c.mode !== "auto") return "";
    // REQ-1503: si la entrada ya está en la cuenta, no se vuelve a publicar. Si no se puede revisar, no se publica.
    const cuenta = await o.fetch(instagramMediaUrl(c));
    if (!cuenta.ok) throw new Error(`no pude revisar si ya se publicó en Instagram (HTTP ${cuenta.status}: ${(await cuenta.text()).slice(0, 300)}); no publico para no duplicar`);
    const previoIg = mediaPreviaEnInstagram(JSON.parse((await cuenta.text()) || "{}"), pack.instagram.caption);
    if (previoIg) return `ya estaba publicado (media ${previoIg}); no se repite`;
    for (const l of laminas) { const h = await o.fetch(l, { method: "HEAD" }); if (!h.ok) throw new Error(`la lámina no es pública todavía (${h.status}): ${l}`); }
    let creation: string;
    if (laminas.length === 1) creation = String((await sendForm(o.fetch, instagramSingleRequest(c, laminas[0], pack.instagram.caption))).id);
    else {
      const kids: string[] = [];
      for (const l of laminas) kids.push(String((await sendForm(o.fetch, instagramChildRequest(c, l))).id));
      creation = String((await sendForm(o.fetch, instagramCarouselRequest(c, kids, pack.instagram.caption))).id);
    }
    // Instagram procesa el contenedor antes de publicarlo: se espera a status_code FINISHED (máx. ~2 min).
    for (let i = 0; i < 12; i++) {
      const s = await o.fetch(`https://graph.facebook.com/${c.graph}/${creation}?fields=status_code&access_token=${encodeURIComponent(c.token)}`);
      const st = s.ok ? String((JSON.parse(await s.text()) as { status_code?: string }).status_code) : "";
      if (st === "FINISHED") break;
      if (st === "ERROR") throw new Error("Instagram marcó el contenedor con ERROR");
      await wait(10_000);
    }
    const j = await sendForm(o.fetch, instagramPublishRequest(c, creation));
    return `media ${String(j.id ?? "")}`;
  });

  return { pack, problemas, resultados: out, laminas };
}

/** REQ-1081: texto del issue «Redes del día», listo para copiar y pegar. */
export function issueRedesDelDia(o: { post: Post; pack: SocialPack; resultados: Resultado[]; laminas: string[]; url: string }): string {
  const row = (r: Resultado) => `| ${r.red} | ${r.estado} | ${r.detalle.replace(/\|/g, "/")} |`;
  return [
    `**${o.post.title}** — ${o.url}`, "",
    "| Red | Estado | Detalle |", "|---|---|---|", ...o.resultados.map(row), "",
    "### LinkedIn (página de empresa)", "```", o.pack.linkedin, "```", "",
    "### Facebook (página)", "```", o.pack.facebook, "```", "",
    "### Instagram (cuenta business)", "Carrusel (en este orden):", ...o.laminas.map((l, i) => `${i + 1}. ${l}`), "", "Caption:", "```", o.pack.instagram.caption, "```", "",
    `Resumen del artículo: ${plainText(o.post.summary)}`,
  ].join("\n");
}
