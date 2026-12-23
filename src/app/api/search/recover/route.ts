/** REQ-292: GET /api/search/recover?q=&language= → salidas para cero resultados. 404 con SEARCH_SUGGEST_ENABLED apagada. */
import { NextRequest, NextResponse } from "next/server";
import { cached, cacheKey, POLICY } from "@/cache/edge";
import { visibleProviders } from "@/catalog/lib/provider-visibility";
import { isSearchSuggest, recoverFor } from "@/search/suggest";
import { pickLanguage, suggestDeps } from "@/search/suggest-deps";

export async function GET(request: NextRequest) {
  if (!isSearchSuggest(process.env.SEARCH_SUGGEST_ENABLED)) return NextResponse.json({ error: "not found" }, { status: 404 });
  // REQ-12267: la llave y el cálculo usan exactamente el mismo texto.
  const q = (request.nextUrl.searchParams.get("q") ?? "").replace(/\s+/g, " ").trim().slice(0, 80);
  const language = pickLanguage(request.nextUrl.searchParams.get("language"));
  try {
    const body = await cached(cacheKey("recover", { language, q, vis: visibleProviders(process.env as Record<string, string | undefined>).join(), v: 2 }), POLICY.toursList, async () => recoverFor(suggestDeps(), q, language));
    return body ? NextResponse.json(body) : NextResponse.json({ error: "empty" }, { status: 400 });
  } catch (error) {
    console.error("[busqueda] recuperación no disponible:", (error as Error).message);
    return NextResponse.json({ error: "unavailable" }, { status: 503 });
  }
}
