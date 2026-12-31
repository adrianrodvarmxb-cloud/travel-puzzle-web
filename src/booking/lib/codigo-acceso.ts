/** REQ-3405 · Reglas del código de «Mi reserva»: 6 dígitos, solo su huella, 10 minutos, un uso y 3 intentos. Puro. */

// Apagado hasta que exista la plantilla en Meta y el OK del PO (constante: el Worker está en el tope de 128 variables).
export const CODIGO_RESERVA_ON: boolean = false;
export const VIGENCIA_SEG = 10 * 60;
export const MAX_INTENTOS = 3;

export interface RegistroCodigo { hash: string; expira: number; intentos: number }

// REQ-3405
export function folioBuscado(texto: unknown): string | null {
  const f = String(texto ?? "").trim().toUpperCase().replace(/^TP-/, "");
  return /^[A-Z0-9-]{2,40}$/.test(f) ? f : null;
}

async function huella(folio: string, codigo: string): Promise<string> {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${folio}:${codigo}`));
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// REQ-3405
export async function generarCodigo(folio: string, bytes: Uint8Array, ahora: number): Promise<{ codigo: string; registro: RegistroCodigo }> {
  const codigo = String(((bytes[0] << 16) | (bytes[1] << 8) | bytes[2]) % 1_000_000).padStart(6, "0");
  return { codigo, registro: { hash: await huella(folio, codigo), expira: ahora + VIGENCIA_SEG * 1000, intentos: 0 } };
}

// REQ-3405
export async function verificarCodigo(folio: string, registro: RegistroCodigo | null, intento: unknown, ahora: number): Promise<{ ok: boolean; registro: RegistroCodigo | null }> {
  if (!registro || ahora > registro.expira || registro.intentos >= MAX_INTENTOS) return { ok: false, registro };
  const ok = (await huella(folio, String(intento ?? "").trim())) === registro.hash;
  return { ok, registro: { ...registro, intentos: ok ? MAX_INTENTOS : registro.intentos + 1 } };
}
