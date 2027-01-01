import { autenticadoComo } from "./clasificar";
// Puro · REQ-11295: Mila lee en Gmail (travelpuzzlemexico@gmail.com, donde viven adrianrodvar@, claulet@ y comercial@)
// los hilos con cada proveedor. Aquí solo se arma la consulta, se normaliza la respuesta de `users.threads.get`
// (format=full) y se deduplica por Message-ID. Sin fetch, sin D1, sin cPanel.
import { BLOQUEADOS } from "./identificar";
import { rutaDocumento } from "./documentos";

/** REQ-11295, REQ-11299: la credencial de Gmail (JSON). Es un secreto de GitHub Actions que carga el PO (docs/runbook/gmail-mila.md);
 * nunca vive en el repo ni en el Worker. */
export interface GmailCredencial { client_id: string; client_secret: string; refresh_token: string }

/** REQ-12536: en vez del refresh token, la dirección y la llave del puente de Apps Script (src/scripts/gmail-puente/). */
export interface GmailPuente { url: string; llave: string }
export type GmailAcceso = GmailCredencial | GmailPuente;
const PUENTE = /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/;

/** REQ-11295: el scope es solo lectura. */
export const GMAIL_SCOPE = "https://www.googleapis.com/auth/gmail.readonly";
/** REQ-11295: topes por corrida (el workflow corre cada hora en horario de oficina). */
export const TOPES = { hilosPorProveedor: 5, hilos: 15, mensajes: 40, recibidos: 50, bytesAdjunto: 15 * 1024 * 1024, enviados: 30 } as const;
/** REQ-11295: sin lectura previa del proveedor, se leen los últimos 30 días; nunca más de 90. */
export const DIAS = { porOmision: 30, maximo: 90, margen: 1 } as const;
/** REQ-11295: marca del origen en `ProveedorMensaje.resumen` (sin migración; igual que «[borrador programado …]»). */
export const MARCA_GMAIL = "[gmail]";

const PUBLICOS = new Set(["gmail.com", "googlemail.com", "hotmail.com", "outlook.com", "yahoo.com", "yahoo.com.mx", "icloud.com"]);
const INTERNO = /@(.+\.)?travelpuzzle\.com(\.mx)?$/i;
const CORREO = /^[^\s@<>"(),;:]+@[a-z0-9.-]+\.[a-z]{2,}$/i;
const DOMINIO = /^[a-z0-9.-]+\.[a-z]{2,}$/i;

// REQ-11295, REQ-12536: la credencial o el puente válidos, o null (sin ellos, la lectura de Gmail queda apagada).
export function leerCredencial(raw?: string): GmailAcceso | null {
  try {
    const v = JSON.parse(raw ?? "");
    if (typeof v?.url === "string" && PUENTE.test(v.url) && typeof v.llave === "string" && v.llave.length >= 32) return { url: v.url, llave: v.llave };
    const ok = ["client_id", "client_secret", "refresh_token"].every((k) => typeof v?.[k] === "string" && v[k].trim() !== "");
    return ok ? { client_id: v.client_id, client_secret: v.client_secret, refresh_token: v.refresh_token } : null;
  } catch { return null; }
}

// REQ-11638: el plan empieza en un proveedor distinto cada media hora. Con el tope de hilos por corrida, recorrerlo siempre
// en el mismo orden dejaba a los últimos sin leer nunca (18-12-2026: 11 de 34 consultados; tablero y Archivo descuadrados).
export function rotarPlan<T>(plan: T[], hoy: string): T[] {
  if (!plan.length) return plan;
  const k = Math.floor(Date.parse(hoy) / 1_800_000) % plan.length;
  return [...plan.slice(k), ...plan.slice(0, k)];
}

// REQ-11661: los proveedores con un envío nuestro aún sin registrar van antes de la rotación, para que ningún correo
// de Mila tarde más de una corrida en verse en el tablero (18-12-2026: el de Jordan llevaba 22 h sin registrarse).
export function priorizarPlan<T extends { id: string }>(plan: T[], primero: string[]): T[] {
  const ids = new Set(primero);
  return [...plan.filter((p) => ids.has(p.id)), ...plan.filter((p) => !ids.has(p.id))];
}

// REQ-11295: días para `newer_than` desde la última lectura del proveedor (con un día de margen).
export function diasDesde(ultimaLectura: string | null | undefined, hoy: string): number {
  const t = ultimaLectura ? Date.parse(ultimaLectura) : NaN;
  if (!Number.isFinite(t)) return DIAS.porOmision;
  const dias = Math.ceil((Date.parse(hoy) - t) / 86_400_000) + DIAS.margen;
  return Math.min(DIAS.maximo, Math.max(1, dias));
}

// REQ-11295: la consulta de Gmail de un proveedor: from/to/cc de sus correos (los que no rebotaron) y de sus dominios
// propios (un dominio público solo cuenta por dirección exacta). FREETOUR nunca (REQ-1294). null si no hay nada que buscar.
export function consultaProveedor(p: { correos: string[]; dominios: string[]; correosInvalidos?: string[]; bloqueado?: boolean }, ultimaLectura: string | null | undefined, hoy: string): string | null {
  if (p.bloqueado) return null;
  const invalidos = new Set((p.correosInvalidos ?? []).map((x) => x.toLowerCase()));
  const correos = p.correos.map((x) => x.trim().toLowerCase()).filter((x) => CORREO.test(x) && !invalidos.has(x));
  const dominios = p.dominios.map((x) => x.trim().toLowerCase().replace(/^@/, "")).filter((d) => DOMINIO.test(d) && !PUBLICOS.has(d));
  const terminos = [...new Set([...correos, ...dominios])].filter((t) => !BLOQUEADOS.test(t.split("@").pop() ?? ""));
  if (!terminos.length) return null;
  const partes = terminos.flatMap((t) => [`from:${t}`, `to:${t}`, `cc:${t}`]);
  return `{${partes.join(" ")}} newer_than:${diasDesde(ultimaLectura, hoy)}d`;
}

// --- Normalización de users.threads.get (format=full) ---

export interface GmailHeader { name: string; value: string }
export interface GmailParte {
  partId?: string; mimeType?: string; filename?: string; headers?: GmailHeader[];
  body?: { attachmentId?: string; size?: number; data?: string }; parts?: GmailParte[];
}
export interface GmailMensajeApi { id: string; threadId?: string; labelIds?: string[]; internalDate?: string; payload?: GmailParte }
export interface GmailHiloApi { id: string; messages?: GmailMensajeApi[] }

export interface AdjuntoGmail { nombre: string; mime: string; attachmentId: string | null; tamano: number; datos?: string }
export interface MensajeGmail {
  gmailId: string; hiloId: string; messageId: string; inReplyTo: string | null; references: string[];
  de: string; para: string[]; cc: string[]; fecha: string; asunto: string; texto: string;
  adjuntos: AdjuntoGmail[]; encabezados: Record<string, string>; enviadoPorNosotros: boolean; borrador: boolean;
}

// REQ-11295: base64url (Gmail) a bytes.
export function decodificarBase64Url(s: string): Uint8Array {
  const b64 = s.replace(/-/g, "+").replace(/_/g, "/").replace(/\s+/g, "");
  const relleno = b64 + "=".repeat((4 - (b64.length % 4)) % 4);
  const bin = atob(relleno);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

const charsetDe = (ct?: string) => /charset="?([^";\s]+)"?/i.exec(ct ?? "")?.[1]?.toLowerCase() ?? "utf-8";
function texto(bytes: Uint8Array, charset: string): string {
  // REQ-12269: la API de Gmail suele entregar UTF-8 aunque el encabezado diga latin-1 («€» salía «â‚¬»).
  if (/^(iso-8859|windows-12|us-ascii|latin)/.test(charset)) try { return new TextDecoder("utf-8", { fatal: true }).decode(bytes); } catch { /* no es UTF-8 */ }
  try { return new TextDecoder(charset).decode(bytes); } catch { return new TextDecoder("utf-8").decode(bytes); }
}

const encabezado = (hs: GmailHeader[] | undefined, nombre: string) => hs?.find((h) => h.name.toLowerCase() === nombre.toLowerCase())?.value;

// REQ-11295: «Nombre <a@b.com>, c@d.com» → ["a@b.com", "c@d.com"].
export function direcciones(valor?: string): string[] {
  if (!valor) return [];
  const out: string[] = [];
  for (const m of valor.matchAll(/<([^<>\s]+@[^<>\s]+)>|([^\s<>,;"]+@[^\s<>,;"]+)/g)) {
    const d = (m[1] ?? m[2] ?? "").trim().toLowerCase();
    if (d && !out.includes(d)) out.push(d);
  }
  return out;
}

// REQ-12255: el remitente es la dirección entre los últimos «<>»; lo que diga el nombre visible no cuenta y dos remitentes, ninguno.
export function remitente(valor = ""): string {
  const sinNombre = valor.replace(/"(\\.|[^"\\])*"/g, "");
  const enAngulos = [...sinNombre.matchAll(/<([^<>]*)>/g)].map((m) => m[1]);
  const lista = direcciones(enAngulos.length ? enAngulos.map((x) => `<${x}>`).join(",") : sinNombre);
  return lista.length === 1 ? lista[0] : "";
}

// REQ-12267: tope y patrones que no se releen, para que un HTML hostil no detenga al lector.
const DE_HTML = (h: string) => h.slice(0, 100_000).replace(/<(style|script)[\s\S]*?<\/\1>/gi, "").replace(/<br\s*\/?>/gi, "\n").replace(/<\/(p|div|tr|li|h\d)>/gi, "\n")
  .replace(/<blockquote[\s\S]*?<\/blockquote>/gi, "").replace(/<[^<>]*>/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'");

// REQ-11295: quita el texto citado (líneas «>», «On … wrote:», «El … escribió:», «-----Original Message-----» y el bloque
// «De:/From: … Enviado:/Sent:» de Outlook) y deja solo lo nuevo del mensaje.
export function quitarCitado(t: string): string {
  const lineas = t.replace(/\r\n?/g, "\n").split("\n");
  const corte = (i: number) => {
    const l = lineas[i].trim();
    const dos = `${l} ${(lineas[i + 1] ?? "").trim()}`;
    if (/^-{2,}\s*(original message|mensaje original|forwarded message|mensaje reenviado|原始邮件)\s*-{2,}$/i.test(l)) return true;
    if (/^(on|el)\s.+(wrote|escribió|escribio):$/i.test(l) || /^(on|el)\s.+(wrote|escribió|escribio):$/i.test(dos)) return true;
    if (/^(from|de|发件人)\s?:/i.test(l)) return lineas.slice(i + 1, i + 5).some((x) => /^(sent|enviado|enviado el|envoyé|date|fecha|发送时间)\s?:/i.test(x.trim()));
    return false;
  };
  const fin = lineas.findIndex((_, i) => corte(i));
  const propias = (fin === -1 ? lineas : lineas.slice(0, fin)).filter((l) => !/^\s*>/.test(l));
  return propias.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

function recorrer(p: GmailParte | undefined, f: (p: GmailParte) => void) {
  if (!p) return;
  f(p);
  for (const x of p.parts ?? []) recorrer(x, f);
}

// REQ-11295: un mensaje de la API → mensaje normalizado (sin bajar adjuntos: solo su attachmentId).
export function normalizarMensaje(m: GmailMensajeApi, hiloId: string, buzon?: string): MensajeGmail {
  const hs = m.payload?.headers ?? [];
  let plano: string | null = null, html: string | null = null;
  const adjuntos: AdjuntoGmail[] = [];
  recorrer(m.payload, (p) => {
    const mime = (p.mimeType ?? "").toLowerCase();
    if (p.filename) {
      adjuntos.push({ nombre: p.filename, mime: p.mimeType || "application/octet-stream", attachmentId: p.body?.attachmentId ?? null, tamano: p.body?.size ?? 0, ...(p.body?.data && !p.body.attachmentId && { datos: p.body.data }) });
      return;
    }
    if (!p.body?.data) return;
    const t = texto(decodificarBase64Url(p.body.data), charsetDe(encabezado(p.headers, "Content-Type")));
    if (mime === "text/plain" && plano === null) plano = t;
    else if (mime === "text/html" && html === null) html = t;
  });
  const cuerpo = plano ?? (html !== null ? DE_HTML(html) : "");
  const de = remitente(encabezado(hs, "From"));
  const labels = m.labelIds ?? [];
  const encabezados: Record<string, string> = {};
  for (const h of hs) {
    const k = h.name;
    // La primera «Authentication-Results» es la de Gmail (la más reciente); las de saltos anteriores no se mezclan.
    if (k.toLowerCase() === "authentication-results" && Object.keys(encabezados).some((x) => x.toLowerCase() === "authentication-results")) continue;
    encabezados[k] = encabezados[k] ? `${encabezados[k]}, ${h.value}` : h.value;
  }
  const fechaMs = Number(m.internalDate);
  const fechaHeader = Date.parse(encabezado(hs, "Date") ?? "");
  const fecha = new Date(Number.isFinite(fechaMs) && fechaMs > 0 ? fechaMs : Number.isFinite(fechaHeader) ? fechaHeader : 0).toISOString();
  return {
    gmailId: m.id, hiloId: m.threadId ?? hiloId,
    messageId: (encabezado(hs, "Message-ID") ?? "").trim() || `<gmail-${m.id}@mail.gmail.com>`,
    inReplyTo: encabezado(hs, "In-Reply-To")?.trim() || null,
    references: (encabezado(hs, "References") ?? "").split(/\s+/).map((x) => x.trim()).filter(Boolean),
    de, para: direcciones(encabezado(hs, "To")), cc: direcciones(encabezado(hs, "Cc")), fecha,
    asunto: encabezado(hs, "Subject") ?? "", texto: quitarCitado(cuerpo), adjuntos, encabezados,
    enviadoPorNosotros: labels.includes("SENT") || ((INTERNO.test(de) || (!!buzon && de === buzon.toLowerCase())) && autenticadoComo(de, encabezados)), // REQ-12255
    borrador: labels.includes("DRAFT"),
  };
}

// REQ-11295: un hilo → sus mensajes normalizados, sin borradores y en orden de fecha.
export function mensajesDeHilo(h: GmailHiloApi, buzon?: string): MensajeGmail[] {
  return (h.messages ?? []).map((m) => normalizarMensaje(m, h.id, buzon)).filter((m) => !m.borrador).sort((a, b) => a.fecha.localeCompare(b.fecha));
}

// REQ-11295: deduplica por Message-ID contra lo que ya está en ProveedorMensaje (y dentro del mismo lote).
export function nuevos(mensajes: MensajeGmail[], registrados: Iterable<string>): MensajeGmail[] {
  const vistos = new Set([...registrados].map((x) => x.trim()));
  const out: MensajeGmail[] = [];
  for (const m of mensajes) {
    if (vistos.has(m.messageId)) continue;
    vistos.add(m.messageId);
    out.push(m);
  }
  return out;
}

// REQ-11295: qué adjuntos se bajan: solo de mensajes del proveedor (no nuestros), con extensión de documento
// permitida (`rutaDocumento`) y dentro del tope de tamaño. Lo demás ni se descarga.
export function adjuntosABajar(m: MensajeGmail, proveedorId: string): AdjuntoGmail[] {
  if (m.enviadoPorNosotros) return [];
  return m.adjuntos.filter((a) => (a.attachmentId || a.datos) && a.tamano <= TOPES.bytesAdjunto && rutaDocumento(proveedorId, m.fecha, a.nombre) !== null);
}
