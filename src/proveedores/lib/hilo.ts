// Puro · REQ-11291: el hilo de correo con cada proveedor. Antes, el envío por Resend guardaba `<id@resend.dev>`, que no es el
// Message-ID real del correo, y `References` llevaba solo el último In-Reply-To; la respuesta siguiente no quedaba en el
// hilo del proveedor. Aquí: un Message-ID propio y estable por correo (se manda en el encabezado `Message-ID`) y la cadena
// de `References` acumulada con tope. La «cadena del hilo» son Message-IDs separados por espacio; el último es al que se
// responde (RFC 5322 §3.6.4). Un solo Message-ID es una cadena válida, así que lo ya guardado (hiloId, inReplyTo) sigue sirviendo.

export const DOMINIO_HILO = "travelpuzzle.com.mx";
/** Tope de la cadena: Message-IDs y caracteres. Se conserva el primero (raíz del hilo) y los más recientes. */
export const MAX_IDS_HILO = 20;
export const MAX_LARGO_HILO = 900;

// FNV-1a de 32 bits: corto, estable y sin dependencias (no es criptográfico ni lo necesita).
function fnv1a(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, "0");
}

/** REQ-11291: Message-ID propio, estable para el mismo correo (base + semilla): `<borrador-<id>.<hash>@travelpuzzle.com.mx>`. */
export function mensajeIdPropio(base: string, semilla = ""): string {
  const limpio = base.replace(/[^A-Za-z0-9._-]/g, "").replace(/^[.]+|[.]+$/g, "").slice(0, 80) || "correo";
  return `<${limpio}.${fnv1a(`${base}|${semilla}`)}@${DOMINIO_HILO}>`;
}

/** Los Message-IDs de una cadena (`<a> <b>`, separados por espacio o coma); un id suelto sin `<>` se envuelve. */
export function idsDeCadena(cadena?: string | null): string[] {
  const s = (cadena ?? "").trim();
  if (!s) return [];
  const conPicos = s.match(/<[^<>\s]+>/g);
  if (conPicos) return conPicos;
  return s.split(/[\s,]+/).filter(Boolean).map((x) => `<${x.replace(/^<|>$/g, "")}>`);
}

/** El Message-ID al que se responde: el último de la cadena. */
export function ultimoDelHilo(cadena?: string | null): string | null {
  const ids = idsDeCadena(cadena);
  return ids[ids.length - 1] ?? null;
}

/** REQ-11291: la cadena guardada más el nuevo Message-ID, sin repetidos y con tope (raíz + los más recientes). */
export function encadenar(cadena: string | null | undefined, nuevo?: string | null): string {
  const ids = idsDeCadena(cadena);
  for (const n of idsDeCadena(nuevo)) {
    const i = ids.indexOf(n);
    if (i >= 0) ids.splice(i, 1);
    ids.push(n);
  }
  return recortar(ids).join(" ");
}

function recortar(ids: string[]): string[] {
  if (ids.length <= 1) return ids;
  const [raiz, ...resto] = ids;
  const r = resto.slice(-(MAX_IDS_HILO - 1));
  while (r.length > 1 && [raiz, ...r].join(" ").length > MAX_LARGO_HILO) r.shift();
  return [raiz, ...r].join(" ").length > MAX_LARGO_HILO ? r : [raiz, ...r];
}

/** REQ-11291: los encabezados de respuesta para una cadena: `In-Reply-To` = el último; `References` = la cadena con tope. */
export function cabecerasHilo(cadena?: string | null): { "In-Reply-To": string; References: string } | undefined {
  const refs = encadenar(cadena);
  const ultimo = ultimoDelHilo(refs);
  return ultimo ? { "In-Reply-To": ultimo, References: refs } : undefined;
}

const encabezado = (h: Record<string, string> | undefined, nombre: string) =>
  Object.entries(h ?? {}).find(([k]) => k.toLowerCase() === nombre)?.[1];

/**
 * REQ-11291: la cadena que queda guardada al llegar un correo. Si trae `References`, esa es la cadena del hilo (la del
 * remitente manda) más su Message-ID; si solo trae `In-Reply-To` y responde a nuestra cadena, se acumula; si responde a
 * otro mensaje, la cadena empieza en ese; si no responde a nada, empieza un hilo nuevo con su Message-ID.
 */
export function cadenaEntrante(guardada: string | null | undefined, encabezados: Record<string, string> | undefined, messageId: string): string {
  const refs = encabezado(encabezados, "references");
  if (refs && idsDeCadena(refs).length) return encadenar(refs, messageId);
  const responde = ultimoDelHilo(encabezado(encabezados, "in-reply-to"));
  if (responde) {
    const ids = idsDeCadena(guardada);
    const i = ids.indexOf(responde);
    return encadenar(i >= 0 ? ids.slice(0, i + 1).join(" ") : responde, messageId);
  }
  return encadenar(null, messageId);
}

/**
 * REQ-11291: los encabezados del envío por Resend: `Message-ID` propio (el que trae el correo, o uno estable derivado de
 * su llave de idempotencia) y, si responde a algo, `In-Reply-To` y `References` de su cadena. Devuelve también el
 * Message-ID que hay que guardar.
 */
export function encabezadosEnvio(c: { messageId?: string; inReplyTo?: string; idempotencyKey?: string; subject: string; to: string[] }, nuevoId: () => string = () => crypto.randomUUID()): { messageId: string; headers: Record<string, string> } {
  const messageId = c.messageId ?? mensajeIdPropio(c.idempotencyKey ?? `correo-${nuevoId()}`, `${c.to.join(",")}|${c.subject}`);
  return { messageId, headers: { "Message-ID": messageId, ...cabecerasHilo(c.inReplyTo) } };
}
