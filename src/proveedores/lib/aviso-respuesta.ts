// Puro · REQ-11421: el aviso a Adri cuando un proveedor responde. Petición del PO (13-12-2026): «llegan muchas veces y no
// entiendo que avisan o que se hace revisalo». Corto y en español: «<Proveedor> respondió: <lo que dijo en una línea>» y
// «Qué hacer: …». Si no hay nada que Adri deba hacer, no se avisa (null). Reemplaza a `textoPropuestaCierre` en la entrada
// de correos; aquel se conserva sin uso (regla «no borrar código»).
import type { Pregunta, PropuestaCierre } from "./preguntas";
import { opcionesRespuesta, type OpcionPO } from "./decision-po"; // REQ-11593

const SALUDO = /^(hola|buen(o|a)s?\s+(d[ií]as?|tardes?|noches?)|estimad[oa]s?|querid[oa]s?|apreciad[oa]s?|saludos|cordial saludo|reciban un cordial saludo|hi|hello|dear|good (morning|afternoon|evening)|greetings)\b[^,:!.\n]{0,40}[,:!.]?\s*/i;
const MAX = 140;

const corta = (t: string) => (t.length > MAX ? `${t.slice(0, MAX - 1).trimEnd()}…` : t);
const nombre = (p: Pregunta) => p.es.trim().replace(/[.:;]$/, "");

// REQ-11795: «Estimada Mila, Buenos días!» son dos saludos; se quitan todos.
const sinSaludos = (l: string): string => { const x = l.replace(SALUDO, "").trim(); return x === l ? x : sinSaludos(x); };

// REQ-11421: la primera frase útil del correo (sin saludo ni enlaces), en una línea.
export function resumenUnaLinea(texto: string): string {
  const lineas = texto.replace(/\r\n?/g, "\n").split("\n").map((l) => l.replace(/https?:\/\/\S+/g, "").replace(/\s+/g, " ").trim()).filter(Boolean);
  const util = lineas.map(sinSaludos).find(Boolean) ?? "";
  if (!util) return "(sin texto; revisa el correo)";
  const frase = /^(.+?[.!?])(\s|$)/.exec(util)?.[1] ?? util;
  return corta(frase);
}

// REQ-11421: el aviso al PO, o null si no hay nada que hacer.
// REQ-11593: con `proveedorId`, el aviso lleva botones (cerrar en la ficha, dejarlas abiertas, ver estado).
// REQ-11671 (Adri 19-12-2026 «No es verdad»: llegaba un bloque de 10 líneas sin botones): con opciones, el WhatsApp lleva
// un resumen de 2 líneas (`whatsapp`) y el detalle queda en el correo y en «Ver estado».
export function avisoRespuesta(d: { proveedor: string; texto: string; propuesta: PropuestaCierre; proveedorId?: string }): { asunto: string; texto: string; opciones?: OpcionPO[]; whatsapp?: string } | null {
  const { contestadas, abiertas } = d.propuesta;
  const medias = d.propuesta.aMedias ?? [];
  const sinMedias = abiertas.filter((p) => !medias.some((m) => m.id === p.id));
  const pregunta = /\?/.test(d.texto.replace(/https?:\/\/\S+/g, ""));
  const hacer: string[] = [];
  if (contestadas.length) hacer.push(`revisa y cierra en la ficha del proveedor: ${contestadas.map(nombre).join("; ")}.`);
  else if (medias.length) hacer.push(`revisa en la ficha del proveedor; contestó a medias: ${medias.map(nombre).join("; ")}.`);
  if (pregunta) hacer.push(contestadas.length || medias.length ? "y contéstale lo que pregunta." : "contéstale lo que pregunta.");
  if (!hacer.length) return null;
  const lineas = [`${d.proveedor} respondió: ${resumenUnaLinea(d.texto)}`, `Qué hacer: ${hacer.join(" ")}`];
  if (contestadas.length && medias.length) lineas.push(`Contestó a medias: ${medias.map(nombre).join("; ")}.`);
  if (sinMedias.length) lineas.push(`${sinMedias.length === 1 ? "Sigue abierta" : "Siguen abiertas"}: ${sinMedias.map(nombre).join("; ")}.`);
  const opciones = d.proveedorId ? opcionesRespuesta({ proveedorId: d.proveedorId, proveedor: d.proveedor, contestadas }) : [];
  if (!opciones.length) return { asunto: `${d.proveedor} respondió`, texto: lineas.join("\n") };
  const quedan = sinMedias.filter((p) => !contestadas.some((c) => c.id === p.id));
  const n = (k: number, uno: string, varios: string) => `${k} ${k === 1 ? uno : varios}`;
  // REQ-11795: «te hace una pregunta» sin decir cuál no sirve; va la pregunta.
  const suya = d.texto.replace(/https?:\/\/\S+/g, "").replace(/\s+/g, " ").match(/[^.!?¿]*¿?[^.!?]*\?/)?.[0]?.trim();
  const partes = [contestadas.length ? `contestó ${n(contestadas.length, "pregunta", "preguntas")}` : "", medias.length ? `${medias.length} a medias` : "",
    quedan.length ? `${n(quedan.length, "sigue abierta", "siguen abiertas")}` : "", suya ? `te pregunta: «${corta(suya)}»` : pregunta ? "te hace una pregunta" : ""].filter(Boolean);
  const whatsapp = `${d.proveedor} respondió: ${resumenUnaLinea(d.texto).slice(0, 90)}\n${partes.join(", ")}. ¿Qué hago?`;
  return { asunto: `${d.proveedor} respondió`, texto: lineas.join("\n"), opciones, whatsapp };
}
