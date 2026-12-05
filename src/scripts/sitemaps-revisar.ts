/**
 * REQ-11113: recorre sitemap-index.xml de un sitio publicado y revisa cada URL (200 sin redirección, sin noindex,
 * canónica propia). Sale con 1 si alguna falla y deja la lista completa en --salida (JSON) si se pide.
 *   npx tsx src/scripts/sitemaps-revisar.ts https://travelpuzzle.com.mx [--salida archivo.json] [--concurrencia 8]
 */
import { writeFileSync } from "node:fs";
import { pageProblems, sitemapLocs } from "../seo/lib/sitemap-audit";

const args = process.argv.slice(2);
const site = (args.find((a) => /^https?:\/\//.test(a)) ?? "https://travelpuzzle.com.mx").replace(/\/+$/, "");
const opt = (n: string) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
const salida = opt("--salida");
const conc = Math.max(1, Number(opt("--concurrencia") ?? 8));
const UA = "TravelPuzzle-SitemapCheck/1.0";

async function get(url: string) {
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(url, { redirect: "manual", headers: { "user-agent": UA }, signal: AbortSignal.timeout(30_000) });
      if (r.status >= 500 && i < 2) { await new Promise((res) => setTimeout(res, 1000 * (i + 1))); continue; }
      return { status: r.status, xRobotsTag: r.headers.get("x-robots-tag"), html: r.status === 200 ? await r.text() : "" };
    } catch (e) {
      if (i === 2) return { status: 0, xRobotsTag: null, html: "", error: String(e) };
    }
  }
  return { status: 0, xRobotsTag: null, html: "" };
}

(async () => {
  const index = await get(`${site}/sitemap-index.xml`);
  if (index.status !== 200) { console.error(`sitemap-index.xml responde ${index.status}`); process.exit(1); }
  const files = sitemapLocs(index.html);
  const urls: string[] = [];
  const porArchivo: Record<string, number> = {};
  for (const f of files) {
    const r = await get(f);
    if (r.status !== 200) { console.error(`${f} responde ${r.status}`); process.exit(1); }
    const locs = sitemapLocs(r.html);
    porArchivo[f.replace(site, "")] = locs.length;
    urls.push(...locs);
  }
  const repetidas = urls.filter((u, i) => urls.indexOf(u) !== i);
  const fallas: { url: string; problemas: string[] }[] = repetidas.map((url) => ({ url, problemas: ["repetida en los sitemaps"] }));
  let next = 0, hechas = 0;
  await Promise.all(Array.from({ length: conc }, async () => {
    while (next < urls.length) {
      const url = urls[next++];
      const problemas = pageProblems({ url, ...(await get(url)) });
      if (problemas.length) fallas.push({ url, problemas });
      if (++hechas % 200 === 0) console.error(`… ${hechas}/${urls.length}`);
    }
  }));
  const resumen = { sitio: site, fecha: new Date().toISOString(), sitemaps: porArchivo, urls: urls.length, fallas };
  if (salida) writeFileSync(salida, JSON.stringify({ ...resumen, lista: urls }, null, 2));
  console.log(JSON.stringify({ ...resumen, fallas: fallas.slice(0, 50), fallasTotal: fallas.length }, null, 2));
  process.exit(fallas.length ? 1 : 0);
})();
