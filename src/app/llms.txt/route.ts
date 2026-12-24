/**
 * REQ-103: llms.txt con La Primera Pieza y los destinos. Tras PRIMERA_PIEZA_ENABLED (apagada = 404, como hoy).
 * Los destinos son los países indexables de /destinos (con slugs); si la base falla, sale sin la lista.
 * REQ-973: suma «## Blog» con las entradas publicadas más recientes.
 */
import { llmsTxt } from "@/seo/lib/robots";
import { isPrimeraPiezaEnabled } from "@/tours/lib/menu";
import { getDestinations, siteUrl } from "@/destinations/server";
import { sitePagesForLlms, blogForLlms, englishForLlms, seccionesForLlms, pilaresForLlms } from "@/site/server";
import { REGIONES, regionH1, regionPath } from "@/destinations/lib/regiones";
import { TEXT_CACHE } from "@/perf/lib/headers";
import { preguntasMarca, telefonoVisible } from "@/about/lib/marca"; // REQ-11611

export const dynamic = "force-dynamic";

export async function GET() {
  if (!isPrimeraPiezaEnabled(process.env.PRIMERA_PIEZA_ENABLED)) return new Response("Not found", { status: 404 });
  const site = siteUrl().replace(/\/+$/, "");
  const tree = await getDestinations().catch((e) => { console.error("[llms.txt] sin destinos:", (e as Error).message); return []; });
  const destinations = tree.filter((c) => c.indexable).map((c) => ({ name: c.name, url: `${site}${c.href}` }));
  return new Response(llmsTxt({ siteUrl: site, destinations, regions: REGIONES.map((r) => ({ name: regionH1(r, "es"), url: `${site}${regionPath(r)}` })) /* REQ-11754 */, secciones: seccionesForLlms(), pilares: pilaresForLlms() /* REQ-11918 */, pages: sitePagesForLlms(), blog: blogForLlms(), english: englishForLlms() /* REQ-11282 */, marca: preguntasMarca("es", { telefono: telefonoVisible(process.env.WHATSAPP_NUMBER), email: process.env.EMAIL_REPLY_TO }) /* REQ-11611 */ }), { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": TEXT_CACHE } } /* REQ-11042 */);
}
