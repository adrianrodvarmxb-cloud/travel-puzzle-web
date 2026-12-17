/**
 * REQ-11466 (INC-038), plan B con OK del PO: CLI de redes-facebook-republicar.yml.
 *   npx tsx src/scripts/redes-facebook-republicar.ts [--desde 2026-12-06] [--borrar] [--seco]
 * Vuelve a publicar como foto cada post gris y, con --borrar, borra el gris. Tabla en republicar-facebook.md.
 */
import { appendFileSync, writeFileSync } from "node:fs";
import { republicarFacebook } from "../redes/republicar-facebook";
import { GRAPH_VERSION_DEFAULT } from "../redes/lib/api";
import { registryPosts } from "../blog/diario-run";
import { postPath } from "../blog/lib/registry";
import { socialPack } from "../redes/lib/textos";
import { laminaUrl } from "../redes/lib/laminas";

(async () => {
  const args = process.argv.slice(2);
  const i = args.indexOf("--desde");
  const desde = new Date(`${i >= 0 ? args[i + 1] : "2026-12-06"}T00:00:00-06:00`);
  const seco = args.includes("--seco");
  const borrar = args.includes("--borrar");
  const { META_PAGE_ID: pageId, META_PAGE_TOKEN: token } = process.env;
  if (!pageId || !token) { console.error("faltan META_PAGE_ID o META_PAGE_TOKEN"); process.exit(1); }
  const sitio = (process.env.SITE_URL || "https://travelpuzzle.com.mx").replace(/\/+$/, "");
  const posts = registryPosts().filter((p) => !p.draft);
  const pieza = (ruta: string) => {
    const p = posts.find((x) => postPath(x) === ruta);
    return p ? { texto: socialPack(p, sitio).facebook, imagen: laminaUrl(p.slug, 1, sitio) } : undefined;
  };
  const r = await republicarFacebook({ pageId, token, graph: process.env.META_GRAPH_VERSION || GRAPH_VERSION_DEFAULT, sitio, desde, borrar, seco, pieza, fetch: (u, init) => fetch(u, init) });
  const md = [`## Facebook: republicar como foto desde ${desde.toISOString().slice(0, 10)}${seco ? " (en seco)" : ""}${borrar ? " (borrando los grises)" : ""}`, "",
    "| Post gris | Fecha | Artículo | Post nuevo | ¿Gris borrado? | Detalle |", "|---|---|---|---|---|---|",
    ...r.map((x) => `| ${x.id} | ${x.creado.slice(0, 10)} | ${x.ruta} | ${x.nuevo ?? "—"} | ${x.borrado ? "sí" : "no"} | ${x.detalle} |`),
    "", r.length ? "" : "Ningún post gris en ese periodo."].join("\n");
  writeFileSync("republicar-facebook.md", md);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, md);
  console.log(md);
  if (!seco && r.some((x) => !x.nuevo)) process.exit(1);
})();
