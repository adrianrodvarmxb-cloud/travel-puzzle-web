/**
 * REQ-11466 (INC-038): CLI del workflow redes-facebook-reparar.yml.
 *   npx tsx src/scripts/redes-facebook-reparar.ts [--desde 2026-12-06] [--seco]
 * Vuelve a leer en Facebook el enlace de cada post de la página sin imagen desde la fecha y escribe la tabla en
 * reparar-facebook.md (y en el resumen del job). Sale con 1 si alguno quedó sin imagen.
 */
import { appendFileSync, writeFileSync } from "node:fs";
import { repararFacebook } from "../redes/reparar-facebook";
import { GRAPH_VERSION_DEFAULT } from "../redes/lib/api";

(async () => {
  const args = process.argv.slice(2);
  const i = args.indexOf("--desde");
  const desde = new Date(`${i >= 0 ? args[i + 1] : "2026-12-06"}T00:00:00-06:00`);
  const seco = args.includes("--seco");
  const { META_PAGE_ID: pageId, META_PAGE_TOKEN: token } = process.env;
  if (!pageId || !token) { console.error("faltan META_PAGE_ID o META_PAGE_TOKEN"); process.exit(1); }
  const r = await repararFacebook({ pageId, token, graph: process.env.META_GRAPH_VERSION || GRAPH_VERSION_DEFAULT, sitio: process.env.SITE_URL || "https://travelpuzzle.com.mx", desde, seco, fetch: (u, init) => fetch(u, init) });
  const md = [`## Facebook: posts sin imagen desde ${desde.toISOString().slice(0, 10)}${seco ? " (en seco)" : ""}`, "",
    "| Post | Fecha | Enlace | Imagen que lee Facebook | ¿Tarjeta con imagen? | Detalle |", "|---|---|---|---|---|---|",
    ...r.map((x) => `| ${x.id} | ${x.creado.slice(0, 10)} | ${x.link.split("?")[0]} | ${x.imagenLeida ?? "—"} | ${x.conImagen ? "sí" : "no"} | ${x.detalle} |`),
    "", r.length ? "" : "Ningún post de enlace sin imagen en ese periodo."].join("\n");
  writeFileSync("reparar-facebook.md", md);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, md);
  console.log(md);
  if (!seco && r.some((x) => !x.conImagen)) process.exit(1);
})();
