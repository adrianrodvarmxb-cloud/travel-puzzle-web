/**
 * REQ-11174 · Firma de las llamadas a TourCMS.
 * Cadena: CANAL/AGENTE/VERBO/HORA_UNIX/RUTA (la ruta lleva su querystring). HMAC-SHA256 con la clave privada,
 * en base64 y codificada como rawurlencode de PHP. Cabeceras: x-tourcms-date (hora UNIX) y
 * Authorization: «TourCMS CANAL:AGENTE:FIRMA». Usa Web Crypto (sirve igual en el Worker y en las pruebas).
 */
export type TourcmsVerb = "GET" | "POST";

// REQ-11174
export function stringToSign(channelId: number, agentId: number, verb: TourcmsVerb, outboundTime: number, path: string): string {
  return `${channelId}/${agentId}/${verb}/${outboundTime}${path}`;
}

/** rawurlencode de PHP: además de encodeURIComponent, codifica ! ' ( ) *. */
export function rawUrlEncode(value: string): string {
  return encodeURIComponent(value).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
}

function toBase64(bytes: ArrayBuffer): string {
  let binary = "";
  for (const b of new Uint8Array(bytes)) binary += String.fromCharCode(b);
  return btoa(binary);
}

// REQ-11174
export async function signTourcms(apiKey: string, toSign: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(apiKey), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = await crypto.subtle.sign("HMAC", key, enc.encode(toSign));
  return rawUrlEncode(toBase64(mac));
}

// REQ-11174
export async function tourcmsHeaders(
  opts: { apiKey: string; channelId: number; agentId: number; verb: TourcmsVerb; path: string; outboundTime: number },
): Promise<Record<string, string>> {
  const sig = await signTourcms(opts.apiKey, stringToSign(opts.channelId, opts.agentId, opts.verb, opts.outboundTime, opts.path));
  return {
    "x-tourcms-date": String(opts.outboundTime),
    Authorization: `TourCMS ${opts.channelId}:${opts.agentId}:${sig}`,
    "Content-Type": 'text/xml;charset="utf-8"',
  };
}
