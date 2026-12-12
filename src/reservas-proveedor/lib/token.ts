// Puro (Web Crypto) · REQ-11256 (plan REQ-11153, gate A firmado): enlaces firmados de un solo uso para el proveedor.
// El token firma «folio|acción|vence|nonce» con HMAC-SHA256. Los dos enlaces de una solicitud (confirmar / rechazar)
// comparten el nonce; en la base solo se guarda el hash del nonce (tokenHash). Al usar cualquiera de los dos, la raíz
// del dominio borra tokenHash y ambos dejan de servir (un solo uso). El nonce lo genera quien llama (sin Math.random aquí).

export const ACCIONES = ["confirmar", "rechazar"] as const;
export type Accion = (typeof ACCIONES)[number];

const enc = new TextEncoder();
const dec = new TextDecoder();
const b64url = (buf: ArrayBuffer | Uint8Array) =>
  btoa(String.fromCharCode(...new Uint8Array(buf instanceof Uint8Array ? buf : new Uint8Array(buf)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
function desdeB64url(s: string): string | null {
  try {
    const b = atob(s.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (s.length % 4)) % 4));
    return dec.decode(Uint8Array.from(b, (c) => c.charCodeAt(0)));
  } catch { return null; }
}

// REQ-11256: comparación en tiempo constante (no corta en la primera diferencia).
export function igualesTiempoConstante(a: string, b: string): boolean {
  let diff = a.length ^ b.length;
  const n = Math.max(a.length, b.length);
  for (let i = 0; i < n; i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}

async function firma(secret: string, payload: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", enc.encode(`reserva-proveedor:${secret}`), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64url(await crypto.subtle.sign("HMAC", key, enc.encode(payload)));
}

// REQ-11256: hash del nonce que se guarda en ReservaSolicitud.tokenHash (nunca el token ni el nonce).
export async function hashNonce(nonce: string): Promise<string> {
  return b64url(await crypto.subtle.digest("SHA-256", enc.encode(`nonce:${nonce}`)));
}

// REQ-11256
export async function firmarToken(secret: string, p: { folio: string; accion: Accion; vence: number; nonce: string }): Promise<string> {
  if (!secret) throw new Error("sin secreto para firmar");
  if (/\|/.test(p.folio) || /\|/.test(p.nonce)) throw new Error("folio o nonce inválido");
  const payload = `${p.folio}|${p.accion}|${p.vence}|${p.nonce}`;
  return `${b64url(enc.encode(payload))}.${await firma(secret, payload)}`;
}

/** REQ-11256: los dos enlaces de una solicitud y el hash a guardar. `base` es la URL de la página del proveedor. */
export async function crearEnlaces(secret: string, p: { base: string; folio: string; vence: number; nonce: string }) {
  const url = async (accion: Accion) => `${p.base.replace(/\/+$/, "")}/${await firmarToken(secret, { folio: p.folio, accion, vence: p.vence, nonce: p.nonce })}`;
  return { confirmar: await url("confirmar"), rechazar: await url("rechazar"), tokenHash: await hashNonce(p.nonce) };
}

export type Verificacion =
  | { ok: true; folio: string; accion: Accion }
  | { ok: false; motivo: "formato" | "firma" | "vencido" | "usado" };

/**
 * REQ-11256: verifica firma (tiempo constante), vencimiento y un solo uso: `hashGuardado` es el tokenHash de la
 * solicitud; si es null (ya se usó o se invalidó) o no corresponde al nonce, el enlace no sirve.
 */
export async function verificarToken(secret: string, token: string, p: { ahora: number; hashGuardado: string | null }): Promise<Verificacion> {
  const [cuerpo, sig, ...resto] = (token ?? "").split(".");
  if (!secret || !cuerpo || !sig || resto.length) return { ok: false, motivo: "formato" };
  const payload = desdeB64url(cuerpo);
  const partes = payload?.split("|") ?? [];
  if (!payload || partes.length !== 4) return { ok: false, motivo: "formato" };
  const [folio, accion, venceTxt, nonce] = partes;
  const vence = Number(venceTxt);
  if (!folio || !nonce || !(ACCIONES as readonly string[]).includes(accion) || !Number.isFinite(vence)) return { ok: false, motivo: "formato" };
  if (!igualesTiempoConstante(await firma(secret, payload), sig)) return { ok: false, motivo: "firma" };
  if (vence <= p.ahora) return { ok: false, motivo: "vencido" };
  if (!p.hashGuardado || !igualesTiempoConstante(await hashNonce(nonce), p.hashGuardado)) return { ok: false, motivo: "usado" };
  return { ok: true, folio, accion: accion as Accion };
}

/**
 * REQ-11264: folio que trae el token, SIN verificar la firma: solo sirve para buscar la solicitud (y su tokenHash) antes
 * de llamar a verificarToken. Nunca se actúa con lo que devuelve esto solo.
 */
export function folioDelToken(token: string): string | null {
  const cuerpo = (token ?? "").split(".")[0];
  const partes = cuerpo ? desdeB64url(cuerpo)?.split("|") : undefined;
  return partes && partes.length === 4 && partes[0] ? partes[0] : null;
}
