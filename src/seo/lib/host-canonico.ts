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
