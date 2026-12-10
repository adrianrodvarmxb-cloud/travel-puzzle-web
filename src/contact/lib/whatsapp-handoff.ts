/**
 * Puro · REQ-11178 (PO, 10-12-2026: «que al pedir solicitud de contacto ellos inicien la conversación directo con Mila
 * para evitar la plantilla y el costo»). Al mandar /contacto, el viajero sigue por WhatsApp con su mensaje ya escrito:
 * él abre la conversación con Mila (sin plantilla pagada de Meta) y Mila tiene el contexto desde el primer mensaje.
 */
const MAX = 500;

export interface ContactoPrefill { name: string; topicLabel: string; message: string }

// REQ-11178
export function prefillContacto(p: ContactoPrefill, lang: string): string {
  const nombre = p.name.trim().split(/\s+/)[0] ?? "";
  const msg = p.message.replace(/\s+/g, " ").trim().slice(0, MAX);
  const hola = lang === "es" ? `Hola Travel Puzzle${nombre ? `, soy ${nombre}` : ""}.` : `Hi Travel Puzzle${nombre ? `, I'm ${nombre}` : ""}.`;
  return [hola, p.topicLabel.trim() ? `${p.topicLabel.trim()}:` : "", msg].filter(Boolean).join(" ");
}

// REQ-11178: cambia el texto prellenado de un enlace wa.me (el número sale del servidor, REQ-246). Enlace inválido → null.
export function waConMensaje(waHref: string | null, texto: string): string | null {
  if (!waHref) return null;
  try {
    const u = new URL(waHref);
    if (u.hostname !== "wa.me") return null;
    u.search = `?text=${encodeURIComponent(texto)}`;
    return u.toString();
  } catch { return null; }
}
