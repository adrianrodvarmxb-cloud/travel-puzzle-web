/** I/O · REQ-11767: el sitio le pasa a Mila (zoefel-mila REQ-190) un mensaje de la ventana de plática. Mismo puente firmado de los avisos. */
import { igualesTiempoConstante } from "@/reservas-proveedor/lib/token";
import type { MilaMensaje } from "./lib/mila-chat";

const TIEMPO_MS = 28_000;
const enc = new TextEncoder();

/** Firma de lo que la página dice que se está comprando; el prefijo la separa del uso del secreto en el puente. */
// REQ-11767
export async function firmaContexto(secreto: string, contexto: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", enc.encode(`mila-chat:${secreto}`), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return [...new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(contexto)))].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// REQ-11767
export async function contextoFirmado(m: Pick<MilaMensaje, "contexto" | "firma">, secreto: string | undefined): Promise<boolean> {
  return !!secreto && igualesTiempoConstante(await firmaContexto(secreto, m.contexto), m.firma);
}

/** Burbujas de Mila; lanza si el puente falta, falla o contesta algo sin forma. Vacío = ya lo contestó o no tiene respuesta. */
// REQ-11767
export async function pedirAMilaWeb(m: MilaMensaje, env: Record<string, string | undefined>, f: typeof fetch = fetch): Promise<string[]> {
  const secreto = env.MILA_AVISOS_SECRET;
  const base = new URL(env.MILA_AVISOS_URL ?? "");
  if (!secreto || base.protocol !== "https:") throw new Error("puente de Mila sin configurar");
  const r = await f(`${base.origin}/api/avisos/chat-web`, {
    method: "POST", headers: { authorization: `Bearer ${secreto}`, "content-type": "application/json" }, signal: AbortSignal.timeout(TIEMPO_MS),
    body: JSON.stringify({ negocio: "travel-puzzle", sesion: m.sesion, messageId: m.messageId, texto: m.texto, contexto: m.contexto }),
  });
  if (!r.ok) throw new Error(`Mila ${r.status}`);
  const { burbujas } = (await r.json()) as { burbujas?: unknown };
  if (!Array.isArray(burbujas)) throw new Error("Mila: respuesta sin burbujas");
  return burbujas.filter((b): b is string => typeof b === "string" && b.trim() !== "");
}
