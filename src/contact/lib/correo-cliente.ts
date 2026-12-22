/**
 * Puro · REQ-11697 (plan `docs/plan-mila-contesta-correos-2026-12-20.md`, firmado por Adri el 20-12-2026 19:04 UTC: «1»).
 * Adri, 20-12-2026: «que lo haga mila» y «Mila contesta sola»: el cliente del formulario que contesta por correo a comercial@
 * recibe la respuesta de Mila en el mismo hilo. Aquí viven las reglas: qué se contesta, el tope diario y el correo de vuelta.
 */
import { esc, kit, renderShell, whatsappUrl, UI } from "@/notifications/lib/email-layout";
import { firmaMila } from "@/notifications/lib/remitente-mila";
import { etiquetaLead } from "./seguimiento";
import { prefillAcuse } from "./acuse";
import type { InboundMessage } from "../schemas/message";
import type { LeadGuardado } from "./recordatorio";

// REQ-11697: interruptor en código (tope de 128 variables). Se enciende con REQ-11693, con el OK del PO. Regreso: false.
export const CORREO_CLIENTE_ON = false;
/** Plan firmado: hasta 5 respuestas de Mila por cliente al día; pasado eso, aviso a Adri y Claudia. */
export const TOPE_DIARIO = 5;
const MAX_TEXTO = 4000;

/** Lo que escribió la persona, sin lo citado (líneas con «>» y desde «El … escribió:» / «On … wrote:»). */
// REQ-11697
export function quitarCitado(texto: string): string {
  const lineas = String(texto ?? "").replace(/\r\n/g, "\n").split("\n");
  const out: string[] = [];
  for (const l of lineas) {
    const t = l.trim();
    if (/^(el|on)\b.{0,200}\b(escribió|wrote|a écrit|schrieb|scrisse|escreveu)\s*:?\s*$/i.test(t)) break;
    if (/^-{2,}\s*(mensaje original|original message)\s*-{2,}$/i.test(t) || /^(de|from)\s*:\s.+@/i.test(t)) break;
    if (t.startsWith(">")) continue;
    out.push(l);
  }
  return out.join("\n").replace(/\n{3,}/g, "\n\n").trim().slice(0, MAX_TEXTO);
}

/** «Re: asunto» sin repetir el «Re:». */
// REQ-11697
export const asuntoRe = (asunto: string) => (/^\s*re\s*:/i.test(asunto ?? "") ? String(asunto).trim() : `Re: ${String(asunto ?? "").trim()}`.trim());

/** Encabezados para que la respuesta quede en el mismo hilo. */
// REQ-11697
export function encabezadosHilo(messageId: string, referencias: string[]): Record<string, string> {
  const id = String(messageId ?? "").trim();
  if (!id) return {};
  return { "In-Reply-To": id, References: [...new Set([...referencias, id])].join(" ").slice(0, 2000) };
}

/** Hoy (UTC) para el tope diario. */
export const diaUTC = (now: Date) => now.toISOString().slice(0, 10);

/** REQ-11697: el correo de vuelta: el texto de Mila, el botón a WhatsApp con el código del lead y su firma. */
// REQ-11697
export function respuestaMilaEmail(respuesta: string, l: LeadGuardado & { id: string }, o: { asunto: string; whatsapp?: string; logoUrl: string }): { subject: string; html: string; text: string } {
  const m = (l.tipo === "asesor" ? { kind: "asesor" } : { kind: "contacto", topic: l.tema ?? "otro" }) as InboundMessage;
  const wa = whatsappUrl(o.whatsapp, prefillAcuse(m, l.idioma) + etiquetaLead(l.id));
  const boton = l.idioma === "es" ? "Seguir por WhatsApp con Mila" : "Continue on WhatsApp with Mila";
  const firma = firmaMila(l.idioma);
  const { N9 } = UI;
  const { primary } = kit();
  const parrafos = respuesta.split(/\n{2,}/).map((p) => `<p style="font-size:15px;line-height:1.55;color:${N9};margin:0 0 12px">${p.split("\n").map(esc).join("<br>")}</p>`).join("");
  const body = `<tr><td style="padding:26px 26px 0">${parrafos}</td></tr>
${wa ? `<tr><td style="padding:10px 26px 0">${primary(wa, boton)}</td></tr>` : ""}
<tr><td style="padding:18px 26px 0"><p style="font-size:14px;line-height:1.5;color:${N9};margin:0">${firma.split("\n").map(esc).join("<br>")}</p></td></tr>`;
  const subject = asuntoRe(o.asunto);
  const html = renderShell({ lang: l.idioma, subject, preheader: respuesta.slice(0, 120), logoUrl: o.logoUrl, labels: { myBooking: "", help: "", follow: "", footer: "Travel Puzzle México", slogan: "Te armamos tu viaje" }, body });
  const text = [respuesta, ...(wa ? ["", `${boton}: ${wa}`] : []), "", firma].join("\n");
  return { subject, html, text };
}
