import { NextResponse } from "next/server";
import { loadTripCards } from "@/trips/public-load";
import { toursTrips } from "@/trips/lib/public";
import { packTripsForBrowser } from "@/tours/lib/own-trips-compact";
import { ownTripsLang } from "@/tours/lib/own-trips-view";
import { withFinalTripPath } from "@/tours/lib/card-sources";
import { canonicalHrefs } from "@/seo/lib/itemlist";
import { getDestinations, primeraPiezaOn } from "@/destinations/server";

/**
 * REQ-11307: la lista completa de viajes de /tours (compacta, la misma `packTripsForBrowser` de REQ-10979). La página
 * pinta las primeras 24 y los conteos desde el servidor; el navegador pide esto en tiempo ocioso o al primer cambio de filtro.
 * REQ-172: sin transporte (como la página). Misma caché compartida de las tarjetas (`loadTripCards`).
 */
// REQ-11307
export async function GET(req: Request) {
  const lang = ownTripsLang(new URL(req.url).searchParams.get("lang"));
  if (!lang) return NextResponse.json({ error: "lang inválido" }, { status: 400 });
  // REQ-11524: cada viaje con la ruta de su ficha final (sin el 301 de /viajes); si el árbol falla, la ruta de siempre.
  const resolve = primeraPiezaOn() ? canonicalHrefs(await getDestinations().catch(() => null)) : undefined;
  const body = packTripsForBrowser(toursTrips(await loadTripCards(lang)).map(withFinalTripPath(resolve)));
  // Vacío (apagado o D1 caída): no se guarda en la CDN, para no servir una lista vacía por horas.
  return NextResponse.json(body, {
    headers: { "Cache-Control": body.trips.length ? "public, max-age=60, s-maxage=300, stale-while-revalidate=3600" : "no-store" },
  });
}
