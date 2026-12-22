/**
 * REQ-11162: catálogo completo para asistentes de IA. Tras PRIMERA_PIEZA_ENABLED como llms.txt (apagada = 404).
 * Si la base falla, responde 503 sin cachear (no un catálogo vacío que un asistente guarde como cierto).
 */
import { llmsFullTxt } from "@/seo/lib/llms-full";
import { isPrimeraPiezaEnabled } from "@/tours/lib/menu";
import { getDestinations, siteUrl } from "@/destinations/server";
import { loadFx } from "@/trips/public-load";
import { TEXT_CACHE } from "@/perf/lib/headers";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!isPrimeraPiezaEnabled(process.env.PRIMERA_PIEZA_ENABLED)) return new Response("Not found", { status: 404 });
  const tree = await getDestinations().catch((e) => { console.error("[llms-full.txt] sin destinos:", (e as Error).message); return null; });
  if (!tree) return new Response("Temporalmente no disponible", { status: 503, headers: { "cache-control": "no-store", "retry-after": "300" } });
  const rates = await loadFx().catch(() => null); // REQ-11754: sin tipo de cambio, el precio sale en la moneda del proveedor
  return new Response(llmsFullTxt({ siteUrl: siteUrl(), tree, rates }), { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": TEXT_CACHE } });
}
