/**
 * REQ-12531 · Los textos que vienen del proveedor (punto de encuentro, incluye, mensajes del guía…) nunca llevan su
 * teléfono, correo o enlace: el contacto va por Mila. Puro.
 */
const CORREO = /[^\s@<>()]+@[^\s@<>()]+\.[a-z]{2,}/gi;
const ENLACE = /\b(?:https?:\/\/|www\.|wa\.me\/|t\.me\/)\S+|\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|net|org)(?:\.[a-z]{2})?\b\S*/gi;
// Teléfono: con «+», o 9 dígitos o más una vez quitadas las fechas (que pueden ir seguidas de la hora).
const FECHA = /\d{4}-\d{2}-\d{2}|\d{1,2}[./-]\d{1,2}[./-]\d{4}/g;
const NUMERO = /\+?\(?\d[\d \t().-]{5,}\d/g;

// REQ-12531
export const sinContacto = (texto: string): string =>
  texto.replace(CORREO, "").replace(ENLACE, "").replace(NUMERO, (m) => (m.startsWith("+") || m.replace(FECHA, "").replace(/\D/g, "").length >= 9 ? "" : m))
    .replace(/\(\s*\)/g, "").replace(/[ \t]{2,}/g, " ")
    .replace(/( ?,){2,}/g, ",").replace(/[ \t,;:]+$/gm, "").trim();

/** En mensajes y listas se quita la frase entera que traía el contacto, para no dejar «Mi número es» colgando. */
// REQ-12531
export const sinFrasesDeContacto = (texto: string): string =>
  texto.split(/(?<=[.!?])[ \t]+|\n/).filter((f) => sinContacto(f) === f.replace(/[ \t]{2,}/g, " ").trim().replace(/[ \t,;:]+$/, "")).join(" ").trim();
