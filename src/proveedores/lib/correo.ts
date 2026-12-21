// Puro · REQ-1294 (P1 C, P2 B, P3): el correo que manda Mila. Plantillas aprobadas (texto original en el repo privado, REQ-11706).
import { BLOQUEADOS } from "./identificar";
import { MILA_COPIAS, MILA_REMITENTE, firmaMila } from "../../notifications/lib/remitente-mila";

export const REMITENTE = MILA_REMITENTE; // REQ-11284: fuente única del buzón de Mila
export const COPIAS = [MILA_COPIAS[1], MILA_COPIAS[0]]; // REQ-11472: Claudia y Adri, siempre
// INC-039 (REQ-11470): la firma por omisión es la de Mila con su nombre completo. Las de antes («Mila / Del equipo…», con el
// teléfono de Claudia) quedan como LEGACY_FIRMA y LEGACY_FIRMA_EN, ocultas.
export const FIRMA = firmaMila("es");
export const FIRMA_EN = firmaMila("en");
export const LEGACY_FIRMA = "Mila\nDel equipo de Travel Puzzle\ncomercial@travelpuzzle.com.mx · +52 55 3649 0320 · travelpuzzle.com.mx";
export const LEGACY_FIRMA_EN = "Mila\nTravel Puzzle team\ncomercial@travelpuzzle.com.mx · +52 55 3649 0320 · travelpuzzle.com.mx";

/** REQ-11053: `idempotencyKey` evita que un reintento reenvíe el mismo correo (Resend lo respeta 24 h). */
// REQ-11291: `inReplyTo` es la cadena del hilo (Message-IDs separados por espacio; el último es al que se responde) y
// `messageId` fija el Message-ID propio del correo (sin él, deps.ts lo deriva de `idempotencyKey`; lib/hilo.ts).
export interface Correo { from: string; to: string[]; cc: string[]; subject: string; text: string; inReplyTo?: string; idempotencyKey?: string; messageId?: string }

// REQ-1294: rellena {campos}; una línea con un campo vacío no sale (nunca se inventa un dato).
export function rellenar(plantilla: string, datos: Record<string, string | undefined>): string {
  return plantilla
    .split("\n")
    .filter((l) => [...l.matchAll(/\{([a-z_]+)\}/g)].every((m) => (datos[m[1]] ?? "").trim() !== ""))
    .map((l) => l.replace(/\{([a-z_]+)\}/g, (_, k) => String(datos[k]).trim()))
    .join("\n");
}

// REQ-1294
export function armarCorreo(p: { para: string[]; asunto: string; cuerpo: string; idioma?: "es" | "en"; inReplyTo?: string; firma?: string /* REQ-11251 */ }): Correo | null {
  const para = p.para.map((x) => x.trim().toLowerCase()).filter((x) => x.includes("@"));
  if (!para.length || para.some((x) => BLOQUEADOS.test(x.split("@")[1]))) return null;
  if (!p.asunto.trim() || /\{[a-z_]+\}/.test(p.asunto)) return null;
  const firma = p.firma ?? (p.idioma === "en" ? FIRMA_EN : FIRMA);
  return { from: REMITENTE, to: para, cc: [...COPIAS], subject: p.asunto, text: `${p.cuerpo.trim()}\n\n${firma}`, inReplyTo: p.inReplyTo };
}
