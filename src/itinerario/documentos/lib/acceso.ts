/** Puro · REQ-12504: reglas de los documentos del viajero. Solo boletos y seguro; pasaporte espera al abogado. */
export const DOCUMENTOS_ON: boolean = false;
export const MAX_BYTES = 8_000_000;
export const MAX_DOCUMENTOS = 10;
const DIAS_DESPUES = 30;
export const RAIZ = "viajeros/";

export type Tipo = "application/pdf" | "image/jpeg" | "image/png";

export function tipoDe(b: Uint8Array): Tipo | null {
  const es = (...f: number[]) => f.every((x, i) => b[i] === x);
  return es(0x25, 0x50, 0x44, 0x46) ? "application/pdf" : es(0xff, 0xd8, 0xff) ? "image/jpeg" : es(0x89, 0x50, 0x4e, 0x47) ? "image/png" : null;
}

export async function prefijoDe(email: string): Promise<string> {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`documentos:${email.trim().toLowerCase()}`));
  return `${RAIZ}${Array.from(new Uint8Array(h), (x) => x.toString(16).padStart(2, "0")).join("")}/`;
}

export function venceDocumento(finDelViaje: string | null, now: Date): string {
  const base = Math.max(finDelViaje ? Date.parse(`${finDelViaje}T00:00:00Z`) : 0, now.getTime());
  return new Date(base + DIAS_DESPUES * 86_400_000).toISOString().slice(0, 10);
}

export const claveDe = (prefijo: string, vence: string, id: string, nombre: string): string =>
  `${prefijo}${vence}~${id}~${nombre.split(/[/\\]/).at(-1)!.replace(/[^\p{L}\p{N} ._-]/gu, "_").slice(-80) || "archivo"}`;

export function leerClave(clave: string): { vence: string; id: string; nombre: string } | null {
  const m = /^(\d{4}-\d{2}-\d{2})~([^~]+)~(.+)$/.exec(clave.split("/").at(-1) ?? "");
  return m ? { vence: m[1], id: m[2], nombre: m[3] } : null;
}

export const vencida = (clave: string, hoy: string): boolean => {
  const c = leerClave(clave);
  return !!c && c.vence < hoy;
};
