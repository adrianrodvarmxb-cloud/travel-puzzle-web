// Fixtures de pruebas · REQ-11295: respuestas de la Gmail API inventadas (dominio .test, sin netos, cuentas ni correos reales).
import type { GmailHiloApi, GmailMensajeApi, GmailParte } from "./gmail";

export const b64url = (s: string | Uint8Array) => {
  const bytes = typeof s === "string" ? new TextEncoder().encode(s) : s;
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

export const PROVEEDOR_CORREO = "ventas@ejemplo-dmc.test";
export const DOMINIO = "ejemplo-dmc.test";

export function mensaje(o: {
  id: string; hilo?: string; messageId?: string; inReplyTo?: string; references?: string; de: string; para: string; cc?: string;
  asunto?: string; fechaMs: number; texto?: string; html?: string; labels?: string[]; adjuntos?: { nombre: string; mime: string; id: string; size: number }[]; auth?: string[];
}): GmailMensajeApi {
  const headers = [
    ...(o.auth ?? []).map((v) => ({ name: "Authentication-Results", value: v })),
    { name: "From", value: o.de }, { name: "To", value: o.para }, ...(o.cc ? [{ name: "Cc", value: o.cc }] : []),
    { name: "Subject", value: o.asunto ?? "Alta de proveedor" }, { name: "Date", value: new Date(o.fechaMs).toUTCString() },
    ...(o.messageId ? [{ name: "Message-ID", value: o.messageId }] : []),
    ...(o.inReplyTo ? [{ name: "In-Reply-To", value: o.inReplyTo }] : []),
    ...(o.references ? [{ name: "References", value: o.references }] : []),
  ];
  const cuerpo: GmailParte[] = [];
  if (o.texto !== undefined) cuerpo.push({ partId: "0.0", mimeType: "text/plain", headers: [{ name: "Content-Type", value: "text/plain; charset=UTF-8" }], body: { size: o.texto.length, data: b64url(o.texto) } });
  if (o.html !== undefined) cuerpo.push({ partId: "0.1", mimeType: "text/html", headers: [{ name: "Content-Type", value: "text/html; charset=UTF-8" }], body: { size: o.html.length, data: b64url(o.html) } });
  const parts: GmailParte[] = [
    { partId: "0", mimeType: "multipart/alternative", filename: "", body: { size: 0 }, parts: cuerpo },
    ...(o.adjuntos ?? []).map((a, i) => ({ partId: `${i + 1}`, mimeType: a.mime, filename: a.nombre, body: { attachmentId: a.id, size: a.size } })),
  ];
  return { id: o.id, threadId: o.hilo ?? "h1", labelIds: o.labels ?? ["INBOX"], internalDate: String(o.fechaMs), payload: { partId: "", mimeType: "multipart/mixed", filename: "", headers, body: { size: 0 }, parts } };
}

export const hilo = (id: string, messages: GmailMensajeApi[]): GmailHiloApi => ({ id, messages });
