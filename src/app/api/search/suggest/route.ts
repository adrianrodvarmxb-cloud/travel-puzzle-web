/** REQ-290: GET /api/search/suggest?q=&language= → sugerencias agrupadas. 404 con SEARCH_SUGGEST_ENABLED apagada. */
import { isOrdenNoFreetourPrimero } from "@/tours/lib/orden-origen"; // REQ-11116
import { NextRequest, NextResponse } from "next/server";
import { cached, cacheKey, POLICY } from "@/cache/edge";
import { isSearchSuggest, suggestFor } from "@/search/suggest";
import { pickLanguage, suggestDeps } from "@/search/suggest-deps";
import { visibleProviders } from "@/catalog/lib/provider-visibility";

export async function GET(request: NextRequest) {
  if (!isSearchSuggest(process.env.SEARCH_SUGGEST_ENABLED)) return NextResponse.json({ error: "not found" }, { status: 404 });
  // REQ-12267: la llave y el cálculo usan exactamente el mismo texto.
  const q = (request.nextUrl.searchParams.get("q") ?? "").replace(/\s+/g, " ").trim().slice(0, 80);
  const language = pickLanguage(request.nextUrl.searchParams.get("language"));
  try {
    const body = await cached(cacheKey("suggest", { language, q, vis: visibleProviders(process.env as Record<string, string | undefined>).join(), v: 7 /* REQ-11820, REQ-11825, REQ-12397, REQ-12267 */, orden: isOrdenNoFreetourPrimero(process.env as Record<string, string | undefined>) } /* REQ-1615; REQ-11116 */), POLICY.toursList, async () => (await suggestFor(suggestDeps(), q, language)) ?? { q, corrected: false, correctedLabel: null, items: [] });
    // REQ-11016: cada tecla repetía la consulta; el navegador guarda 60 s (el error de abajo no se guarda).
    return NextResponse.json(body, { headers: { "cache-control": "public, max-age=60, stale-while-revalidate=600" } });
  } catch (error) {
    console.error("[busqueda] sugerencias no disponibles:", (error as Error).message);
    return NextResponse.json({ q, corrected: false, correctedLabel: null, items: [] });
  }
}
