/**
 * REQ-10966 · Autenticación de APItude (Hotelbeds): cabecera Api-key y X-Signature = SHA256 en hex de
 * apiKey + secret + hora UNIX en segundos (developer.hotelbeds.com, Getting Started). Web Crypto: sirve en el Worker y en Node.
 */
// REQ-10966
export async function firmaHotelbeds(apiKey: string, secret: string, segundos: number): Promise<string> {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${apiKey}${secret}${segundos}`));
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// REQ-10966
export async function hotelbedsHeaders(apiKey: string, secret: string, segundos: number): Promise<Record<string, string>> {
  return {
    "Api-key": apiKey,
    "X-Signature": await firmaHotelbeds(apiKey, secret, segundos),
    Accept: "application/json",
    "Content-Type": "application/json",
  };
}
