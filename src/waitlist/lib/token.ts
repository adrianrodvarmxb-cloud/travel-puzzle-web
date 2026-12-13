// Puro (Web Crypto) · REQ-11408: enlaces de la lista de espera. El token es aleatorio (lo genera quien llama) y en la
// base solo se guarda su SHA-256 en hex: quien lea la base no puede armar el enlace.
const enc = new TextEncoder();

// REQ-11408
export async function hashToken(token: string): Promise<string> {
  const h = await crypto.subtle.digest("SHA-256", enc.encode(`lista-espera:${token}`));
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Forma válida de un token (32 bytes en base64url = 43 caracteres). */
// REQ-11408
export function tokenShapeOk(t: string | null | undefined): t is string {
  return typeof t === "string" && /^[A-Za-z0-9_-]{43}$/.test(t);
}

/** 32 bytes aleatorios en base64url. `rand` llena el arreglo (crypto.getRandomValues en el Worker). */
export function newToken(rand: (a: Uint8Array) => Uint8Array): string {
  const b = rand(new Uint8Array(32));
  return btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
