// REQ-10874 (ola 9, decisión 32 / REQ-10610; fuente REQ-10767): el precio en la moneda del visitante se calcula AQUÍ,
// fuera del HTML de la ficha que guarda el borde 5 minutos (REQ-3318: `/api/*` nunca se guarda). El país sale de
// `cf-ipcountry` de esta petición; la tabla, de Banxico + Frankfurter (`loadFxTable`). Tras `LOCAL_CURRENCY_ENABLED`:
// apagada, 404 y el panel se queda con la moneda del proveedor. Nunca neto ni margen: el monto que llega es el público.
import { NextRequest, NextResponse } from "next/server";
import { localCurrencyOn } from "@/ficha/lib/flags";
import { localPrice } from "@/ficha/lib/local-price";
import { parseLocalPriceQuery } from "@/ficha/schemas/local-price-query";
import { loadFxTable } from "@/fx/table";
import { monedaVisitante } from "@/fx/lib/moneda-visitante";
import { visitorCountryFrom } from "@/geo/lib/visitor-country";
import { paisDirigido } from "@/geo/lib/no-dirigidos";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "private, no-store" };

// REQ-10874
export async function GET(request: NextRequest) {
  if (!localCurrencyOn(process.env as Record<string, string | undefined>)) return NextResponse.json({ error: "apagado" }, { status: 404, headers: NO_STORE });
  // REQ-11458 (paso 2, PO 17-12-2026): `?solo=moneda` da la moneda del visitante y su tasa por peso para que tarjetas,
  // carrito y carruseles conviertan sus «MXN $…» en el navegador. México o sin tasa: `moneda: null` (no cambia nada).
  if (request.nextUrl.searchParams.get("solo") === "moneda") {
    const fx = await loadFxTable().catch(() => null);
    return NextResponse.json({ moneda: monedaVisitante(paisDirigido(visitorCountryFrom((n) => request.headers.get(n))), fx) /* REQ-11566 */ }, { headers: NO_STORE });
  }
  const q = parseLocalPriceQuery(request.nextUrl.searchParams);
  if (!q) return NextResponse.json({ error: "consulta inválida" }, { status: 400, headers: NO_STORE });
  const visitorCountry = paisDirigido(visitorCountryFrom((n) => request.headers.get(n))); // REQ-11566: EEE y Reino Unido = desconocido
  const fx = await loadFxTable().catch(() => null);
  const p = localPrice(q.price, { visitorCountry, fx, lang: q.lang, cobroStripe: q.cobroStripe }); // REQ-11211
  return NextResponse.json({ text: p.text, note: p.note ?? null /* REQ-11148 */, shown: p.shown, charge: p.charge, country: visitorCountry, date: fx?.date ?? null }, { headers: NO_STORE });
}
