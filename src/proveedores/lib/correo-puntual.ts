// Puro · REQ-11457 (frente #1206; INC-036): un correo puntual de Mila a un proveedor, aprobado por el PO en el momento
// (tarjeta), que no nace de la revisión diaria. Sale desde comercial@ (REMITENTE) en el MISMO hilo del proveedor, con la
// firma de su método (REQ-11251) y queda en la bandeja (ProveedorBorrador «enviado»), en ProveedorMensaje y en hiloId,
// como un borrador enviado. Sin red ni base: el script hace el envío y el workflow aplica el SQL.
import type { OutgoingEmail } from "@/notifications/resend";
import { MILA_CORREO, MILA_REMITENTE } from "@/notifications/lib/remitente-mila";
import { armarCorreo, type Correo } from "./correo";
import { firmaSeguimiento, revisarSeguimiento } from "./metodo-seguimiento";
import { encabezadosEnvio, encadenar } from "./hilo";

export interface CorreoPuntual { asunto: string; idioma: "es" | "en"; cuerpo: string; adjuntos: string[] }

/** Lee el archivo del correo: encabezado `asunto:` e `idioma:` entre `---` y el cuerpo después. */
// REQ-11457
export function leerCorreoPuntual(md: string): CorreoPuntual | null {
  const m = md.replace(/\r\n/g, "\n").match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!m) return null;
  const campo = (k: string) => m[1].match(new RegExp(`^${k}:\\s*(.+)$`, "m"))?.[1].trim() ?? "";
  const asunto = campo("asunto");
  const idioma = campo("idioma") === "en" ? "en" : "es";
  const cuerpo = m[2].trim();
  // REQ-11485: `adjuntos:` son llaves «<proveedor>/<archivo>» del bucket privado; el repo es público y no guarda el archivo.
  const adjuntos = campo("adjuntos").split(",").map((x) => x.trim()).filter(Boolean);
  if (!adjuntos.every((a) => /^[a-z0-9-]+\/[A-Za-z0-9_-][A-Za-z0-9._-]*\.(pdf|docx|xlsx|pptx|png|jpg)$/.test(a))) return null;
  return asunto && cuerpo ? { asunto, idioma, cuerpo, adjuntos } : null;
}

/** REQ-11485: lo que se le entrega a Resend. Admite un `to`: los demás destinatarios van en copia, no se pierden. */
// REQ-11485
export function salidaResend(c: Correo, headers: Record<string, string>, attachments: NonNullable<OutgoingEmail["attachments"]>): OutgoingEmail {
  const [to, ...otros] = c.to;
  return { from: MILA_REMITENTE, to, cc: [...otros, ...c.cc], subject: c.subject, text: c.text, html: "", replyTo: MILA_CORREO, idempotencyKey: c.idempotencyKey, headers, attachments };
}

const sqlTexto = (s: string) => `'${s.replace(/'/g, "''")}'`;

/**
 * Arma el correo, su Message-ID (estable por `id`: reintentar no duplica) y el SQL que lo registra.
 * Devuelve `bloqueos` si el texto trae algo que un seguimiento nunca lleva (montos, netos, abogado…): entonces no sale.
 */
// REQ-11457
export function prepararCorreoPuntual(p: { id: string; proveedorId: string; para: string[]; correo: Omit<CorreoPuntual, "adjuntos">; hilo: string | null; ahora: string; revision?: string | null /* REQ-11485 */ }):
  { ok: true; correo: Correo; messageId: string; headers: Record<string, string>; sql: string } | { ok: false; bloqueos: string[] } {
  if (!/^[a-z0-9-]{3,80}$/.test(p.id) || !/^[a-z0-9-]{2,60}$/.test(p.proveedorId)) return { ok: false, bloqueos: ["id o proveedor con formato inválido"] };
  const bloqueos = revisarSeguimiento(p.correo.cuerpo);
  if (bloqueos.length) return { ok: false, bloqueos };
  const hilo = (p.hilo ?? "").trim() || undefined;
  const c = armarCorreo({ para: p.para, asunto: p.correo.asunto, cuerpo: p.correo.cuerpo, idioma: p.correo.idioma, inReplyTo: hilo, firma: firmaSeguimiento(p.proveedorId, p.correo.idioma) });
  if (!c) return { ok: false, bloqueos: ["destinatario o asunto inválido"] };
  const correo: Correo = { ...c, idempotencyKey: `borrador-${p.id}` };
  const { messageId, headers } = encabezadosEnvio(correo);
  const nuevoHilo = encadenar(hilo, messageId);
  const sql = [
    `INSERT OR IGNORE INTO "ProveedorBorrador" ("id","proveedorId","tipo","para","cc","asunto","texto","inReplyTo","enviarEn","estado","mensajeId","nota","editadoPor","enviadoEn","createdAt","updatedAt") VALUES (${[
      p.id, p.proveedorId, "puntual", JSON.stringify(correo.to), JSON.stringify(correo.cc), correo.subject, correo.text,
    ].map(sqlTexto).join(",")},${hilo ? sqlTexto(hilo) : "NULL"},${sqlTexto(p.ahora)},'enviado',${sqlTexto(messageId)},${sqlTexto(["Aprobado por el PO en tarjeta (REQ-11457)", p.revision?.trim()].filter(Boolean).join("\n\n"))},'PO',${sqlTexto(p.ahora)},${sqlTexto(p.ahora)},${sqlTexto(p.ahora)});`,
    `INSERT OR IGNORE INTO "ProveedorMensaje" ("id","proveedorId","direccion","asunto","resumen","fecha","tipo") VALUES (${[messageId, p.proveedorId, "salida", correo.subject, correo.text.slice(0, 500), p.ahora, "puntual"].map(sqlTexto).join(",")});`,
    `UPDATE "Proveedor" SET "hiloId"=${sqlTexto(nuevoHilo)}, "updatedAt"=${sqlTexto(p.ahora)} WHERE "id"=${sqlTexto(p.proveedorId)};`,
  ].join("\n");
  return { ok: true, correo, messageId, headers, sql };
}
