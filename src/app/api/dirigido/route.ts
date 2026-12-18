// REQ-11567 («Dejar de dirigirnos a Europa», Adri 18-12-2026 14:56 UTC): el navegador pregunta, ya con «Aceptar», si el
// visitante es de un país al que nos dirigimos, para no cargar GA4 en el EEE ni en el Reino Unido. El país sale de
// `cf-ipcountry` de esta petición (`/api/*` no se guarda en el borde, REQ-3318).
import { NextRequest, NextResponse } from "next/server";
import { visitorCountryFrom } from "@/geo/lib/visitor-country";
import { esNoDirigido } from "@/geo/lib/no-dirigidos";

export const dynamic = "force-dynamic";

// REQ-11567
export function GET(request: NextRequest) {
  const dirigido = !esNoDirigido(visitorCountryFrom((n) => request.headers.get(n)));
  return NextResponse.json({ dirigido }, { headers: { "Cache-Control": "private, no-store" } });
}
