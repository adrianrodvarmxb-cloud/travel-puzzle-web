// REQ-11952: API de conversiones de Meta. Sin el secreto META_CAPI_TOKEN, sin el texto de cookies o sin permiso del
// visitante no manda nada. Responde 204 siempre: la medición nunca rompe la página.
import { NextRequest } from "next/server";
import { META_CONSENTIMIENTO_DESDE, META_DATASET_ID, cuerpoCapi, debeMedirMeta, eventoMetaSchema, rutaMedible } from "@/analitica/lib/meta";
import { visitorCountryFrom } from "@/geo/lib/visitor-country";
import { esNoDirigido } from "@/geo/lib/no-dirigidos";
import { GRAPH_VERSION_DEFAULT } from "@/redes/lib/api";

export const dynamic = "force-dynamic";

// REQ-11952
export async function POST(request: NextRequest) {
  const nada = new Response(null, { status: 204 });
  const token = process.env.META_CAPI_TOKEN;
  if (!token || esNoDirigido(visitorCountryFrom((n) => request.headers.get(n)))) return nada;
  const e = eventoMetaSchema.safeParse(await request.json().catch(() => null));
  if (!e.success) return nada;
  const url = new URL(e.data.url);
  if (!debeMedirMeta({ host: url.hostname, raw: e.data.consentimiento, desde: META_CONSENTIMIENTO_DESDE }) || !rutaMedible(url.pathname)) return nada;
  const cuerpo = cuerpoCapi(e.data, {
    ip: request.headers.get("cf-connecting-ip") ?? undefined,
    ua: request.headers.get("user-agent") ?? undefined,
    fbp: request.cookies.get("_fbp")?.value,
    fbc: request.cookies.get("_fbc")?.value,
  }, Date.now());
  try {
    const r = await fetch(`https://graph.facebook.com/${GRAPH_VERSION_DEFAULT}/${META_DATASET_ID}/events`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify(cuerpo),
      signal: AbortSignal.timeout(5000),
    });
    if (!r.ok) console.warn("meta-capi", r.status);
  } catch {
    console.warn("meta-capi", "sin respuesta");
  }
  return nada;
}
