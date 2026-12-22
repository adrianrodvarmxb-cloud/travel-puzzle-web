/**
 * REQ-11526: un solo host para buscadores. www.travelpuzzle.com.mx responde 301 al dominio sin www (como los referentes),
 * con el mismo camino y consulta. Solo GET y HEAD: un POST que llegue a www no se redirige (perdería el cuerpo).
 * Puro; el middleware lo llama. Las rutas /api quedan fuera del middleware (matcher).
 */
const WWW = "www.travelpuzzle.com.mx";
const APEX = "travelpuzzle.com.mx";

// REQ-11526
export function wwwToApex(url: URL, method: string): string | null {
  if (url.hostname !== WWW || (method !== "GET" && method !== "HEAD")) return null;
  return `https://${APEX}${url.pathname}${url.search}`;
}

/**
 * REQ-11734: http responde 301 a https. El esquema real lo dice `cf-visitor` (lo pone Cloudflare); sin ese encabezado,
 * o si dice https, no se redirige, así que no puede haber ciclo.
 */
export function httpToHttps(url: URL, method: string, cfVisitor: string | null): string | null {
  if (!cfVisitor?.includes('"scheme":"http"') || (method !== "GET" && method !== "HEAD")) return null;
  return `https://${url.host}${url.pathname}${url.search}`;
}
