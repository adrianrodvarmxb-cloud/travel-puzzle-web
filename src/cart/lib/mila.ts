/**
 * REQ-11429 (decisión 44, REQ-10621: «B: Mila lee el carrito del servidor», solo lectura) · Puro.
 * El carrito es anónimo (cookie `<id>.<secreto>`; en base solo la huella SHA-256 del secreto). Para que Mila lo lea sin
 * poder cambiarlo, el botón «Revisar mi viaje con Mila» manda en el mensaje de WhatsApp un código de lectura oculto
 * (caracteres de ancho cero, como el origen de las mini-páginas de Mila, D4): el id del carrito y el inicio de la huella.
 * Con la huella no se puede escribir (escribir pide el secreto, que nunca sale del navegador del dueño).
 */

import { cartLang, type CartLang } from "./copy";

// Mismo juego de caracteres que la atribución de zoefel-mila (src/pages/lib/attribution.js), probado en WhatsApp:
// U+2060 de marca, U+200B = 0 y U+200C = 1. El carrito abre con DOS marcas para no confundirse con el origen.
const MARCA = "⁠";
const BIT = ["​", "‌"] as const;
/** Largo del inicio de la huella que viaja en el código (64 bits; el id ya trae 122 bits al azar). */
export const PREFIJO_HUELLA = 16;
const CODIGO = new RegExp(`^([0-9a-f]{32})([0-9a-f]{${PREFIJO_HUELLA}})$`);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** Texto del mensaje que se llena solo (sin emojis ni códigos visibles). */
export const MENSAJE_MILA = "Hola, quiero revisar mi viaje con Mila.";
// REQ-11763: en el idioma de la página, para que Mila conteste en ese idioma.
const MENSAJES: Record<CartLang, string> = {
  es: MENSAJE_MILA,
  en: "Hi, I'd like to review my trip with Mila.",
  pt: "Olá, quero revisar minha viagem com a Mila.",
  fr: "Bonjour, je voudrais revoir mon voyage avec Mila.",
  it: "Ciao, vorrei rivedere il mio viaggio con Mila.",
  de: "Hallo, ich möchte meine Reise mit Mila prüfen.",
};

/**
 * REQ-11429 · bandera sin variable nueva (el Worker está en el tope de 128): valores nuevos de CART_ADD_ENABLED.
 * "mila" = carrito y botón de Mila en producción; "mila-preview" = carrito en producción y el botón solo en versiones
 * sin tráfico (OK visual del PO). "true" y "preview" siguen igual, sin botón.
 */
// REQ-11429
export function carritoMilaOn(env: Record<string, string | undefined>, previewHost: boolean): boolean {
  const v = (env.CART_ADD_ENABLED ?? "").trim().toLowerCase();
  return v === "mila" || (v === "mila-preview" && previewHost);
}

/** Código de lectura: id sin guiones + inicio de la huella. null si algo no tiene forma válida. */
// REQ-11429
export function codigoLectura(id: string, ownerHash: string): string | null {
  if (!UUID.test(id) || !/^[0-9a-f]{64}$/.test(ownerHash)) return null;
  return id.replace(/-/g, "") + ownerHash.slice(0, PREFIJO_HUELLA);
}

/** Del código de lectura al id del carrito y el inicio de la huella; null si no tiene forma válida. */
// REQ-11429
export function leerCodigoLectura(codigo: string | null | undefined): { id: string; prefijo: string } | null {
  const m = CODIGO.exec(String(codigo ?? "").trim().toLowerCase());
  if (!m) return null;
  const h = m[1];
  return { id: `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`, prefijo: m[2] };
}

/** Código en caracteres de ancho cero: dos marcas, 4 bits por cifra hexadecimal y una marca de cierre. */
// REQ-11429
export function etiquetaOculta(codigo: string): string {
  const bits = [...codigo].map((c) => parseInt(c, 16).toString(2).padStart(4, "0")).join("");
  return `${MARCA}${MARCA}${[...bits].map((b) => BIT[Number(b)]).join("")}${MARCA}`;
}

/** Lo inverso de `etiquetaOculta` (lo usa la prueba; Mila tiene su propia copia en zoefel-mila). */
// REQ-11429
export function leerEtiquetaOculta(texto: string): string | null {
  const m = new RegExp(`${MARCA}${MARCA}([${BIT.join("")}]+)${MARCA}`).exec(texto);
  if (!m || m[1].length % 4) return null;
  let out = "";
  for (let i = 0; i < m[1].length; i += 4) out += parseInt([...m[1].slice(i, i + 4)].map((c) => (c === BIT[1] ? "1" : "0")).join(""), 2).toString(16);
  return out;
}

/** Enlace de WhatsApp a Mila con el código oculto; null sin número o sin código. */
// REQ-11429
export function enlaceMila(whatsapp: string | null | undefined, codigo: string | null, lang?: string | null): string | null {
  const n = String(whatsapp ?? "").replace(/\D/g, "");
  if (!n || !codigo) return null;
  return `https://wa.me/${n}?text=${encodeURIComponent(MENSAJES[cartLang(lang)] + etiquetaOculta(codigo))}`;
}

/** Comparación de la huella guardada con el prefijo del código, sin salida temprana. */
// REQ-11429
export function prefijoCoincide(ownerHash: string, prefijo: string): boolean {
  if (prefijo.length !== PREFIJO_HUELLA || ownerHash.length < PREFIJO_HUELLA) return false;
  let diff = 0;
  for (let i = 0; i < PREFIJO_HUELLA; i++) diff |= ownerHash.charCodeAt(i) ^ prefijo.charCodeAt(i);
  return diff === 0;
}
