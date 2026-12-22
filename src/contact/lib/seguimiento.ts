/**
 * Puro · REQ-11690, REQ-11691 (plan firmado por Adri el 20-12-2026 05:05 UTC; frente #1560). Regla del PO del 19-12-2026:
 * «que el acompañamiento te llevara a iniciar la conversación para lograr que la mayoría la inicien ellos».
 * Quien manda el formulario recibe el acuse de Mila con el botón de WhatsApp; si en 48 h no escribe, Mila le manda UN solo
 * recordatorio por el mismo camino. Para saber si escribió, el botón lleva un código oculto (caracteres de ancho cero).
 */

// REQ-11691: interruptor en código (el Worker está en el tope de 128 variables). Encenderlo manda correos a clientes:
// solo con el OK visual del PO (REQ-11693). Apagado, no se guarda nada ni sale ningún recordatorio. Regreso: false.
export const RECORDATORIO_CONTACTO_ON = false;

/** Adri, 20-12-2026 05:02 UTC: «1» (2 días). */
export const RECORDATORIO_HORAS = 48;
/** Si por algo no salió a tiempo (bandera recién encendida, falla), después de esto ya no se manda: llegaría fuera de lugar. */
export const RECORDATORIO_MAX_DIAS = 5;
/** La fila se borra a los 30 días de creada (plan firmado). */
export const CONSERVAR_DIAS = 30;
/** Horario del recordatorio, en la Ciudad de México: de 9:00 a 20:00. */
export const HORA_DESDE = 9;
export const HORA_HASTA = 20;

const HORA = 3_600_000;
const DIA = 24 * HORA;

// Mismo juego de caracteres que el carrito (src/cart/lib/mila.ts) y el origen de las mini-páginas de Mila, probados en
// WhatsApp: U+2060 de marca, U+200B = 0 y U+200C = 1. El lead abre con TRES marcas (el origen usa una y el carrito dos).
const MARCA = "\u2060";
const BIT = ["\u200b", "\u200c"] as const;
const CODIGO = /^[0-9a-f]{32}$/;
const ETIQUETA = new RegExp(`${MARCA}{3}([${BIT.join("")}]+)${MARCA}`);

/** Código nuevo a partir de 16 bytes al azar (128 bits). */
// REQ-11690
export function codigoLead(bytes: Uint8Array): string {
  if (bytes.length !== 16) throw new Error("codigoLead: se necesitan 16 bytes");
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** El código con forma válida, en minúsculas; null si no. */
// REQ-11692
export function codigoValido(v: unknown): string | null {
  const c = String(v ?? "").trim().toLowerCase();
  return CODIGO.test(c) ? c : null;
}

/** El código en caracteres de ancho cero: tres marcas, 4 bits por cifra y una marca de cierre. */
// REQ-11690
export function etiquetaLead(codigo: string): string {
  const c = codigoValido(codigo);
  if (!c) return "";
  const bits = [...c].map((x) => parseInt(x, 16).toString(2).padStart(4, "0")).join("");
  return `${MARCA}${MARCA}${MARCA}${[...bits].map((b) => BIT[Number(b)]).join("")}${MARCA}`;
}

/** Lo inverso de `etiquetaLead` (lo usan las pruebas; Mila tiene su copia en zoefel-mila REQ-112). */
// REQ-11690
export function leerEtiquetaLead(texto: string): string | null {
  const m = ETIQUETA.exec(texto);
  if (!m || m[1].length % 4) return null;
  let out = "";
  for (let i = 0; i < m[1].length; i += 4) out += parseInt([...m[1].slice(i, i + 4)].map((c) => (c === BIT[1] ? "1" : "0")).join(""), 2).toString(16);
  return codigoValido(out);
}

/** Hora (0 a 23) en la Ciudad de México. */
export function horaCDMX(now: Date): number {
  return Number(new Intl.DateTimeFormat("en-US", { timeZone: "America/Mexico_City", hour: "numeric", hourCycle: "h23" }).format(now));
}

export interface FilaSeguimiento {
  id: string;
  createdAt: string;
  inicioAt: string | null;
  recordatorioAt: string | null;
}

/** ¿Le toca hoy su único recordatorio? 48 h sin abrir el WhatsApp, nunca un segundo, solo de 9:00 a 20:00 (CDMX). */
// REQ-11691
export function tocaRecordatorio(f: FilaSeguimiento, now: Date): boolean {
  if (f.inicioAt || f.recordatorioAt) return false;
  const edad = now.getTime() - Date.parse(f.createdAt);
  if (!Number.isFinite(edad) || edad < RECORDATORIO_HORAS * HORA || edad >= RECORDATORIO_MAX_DIAS * DIA) return false;
  const h = horaCDMX(now);
  return h >= HORA_DESDE && h < HORA_HASTA;
}

/** Fecha antes de la cual las filas se borran (30 días). */
// REQ-11690
export const corteBorrado = (now: Date): string => new Date(now.getTime() - CONSERVAR_DIAS * DIA).toISOString();

/** Fecha desde la cual una fila ya cumplió las 48 h. */
// REQ-11691
export const corteRecordatorio = (now: Date): string => new Date(now.getTime() - RECORDATORIO_HORAS * HORA).toISOString();
