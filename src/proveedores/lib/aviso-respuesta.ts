// Puro · REQ-11421: el aviso a Adri cuando un proveedor responde. Petición del PO (13-12-2026): «llegan muchas veces y no
// entiendo que avisan o que se hace revisalo». Corto y en español: «<Proveedor> respondió: <lo que dijo en una línea>» y
// «Qué hacer: …». REQ-11839 (22-12-2026): toda respuesta se avisa, aunque no haya pregunta abierta. Reemplaza a `textoPropuestaCierre` en la entrada
// de correos; aquel se conserva sin uso (regla «no borrar código»).
import type { Pregunta, PropuestaCierre } from "./preguntas";
import { opcionesRespuesta, type OpcionPO } from "./decision-po"; // REQ-11593

const SALUDO = /^(hola|buen(o|a)s?\s+(d[ií]as?|tardes?|noches?)|estimad[oa]s?|querid[oa]s?|apreciad[oa]s?|saludos|cordial saludo|reciban un cordial saludo|hi|hello|dear|good (morning|afternoon|evening)|greetings)\b[^,:!.\n]{0,40}[,:!.]?\s*/i;
const MAX = 140;

const corta = (t: string) => (t.length > MAX ? `${t.slice(0, MAX - 1).trimEnd()}…` : t);
const nombre = (p: Pregunta) => p.es.trim().replace(/[.:;]$/, "");

// REQ-11795: «Estimada Mila, Buenos días!» son dos saludos; se quitan todos.
const sinSaludos = (l: string): string => { const x = l.replace(SALUDO, "").trim(); return x === l ? x : sinSaludos(x); };

// REQ-11839: saludos y cortesías no dicen nada («Espero estés bien», «Gracias por su correo»).
const CORTESIA = /^(esper(o|amos)\b|i hope\b|hope (you|this)\b|(muchas )?gracias (por|a)\b|thank(s| you) (for|so)\b|mi nombre es\b|my name is\b|feliz\b|classification:|¿?c[oó]mo (est[aá]|te va)|how are you)/i;
const PIDE = /\?|\b(me gustar[ií]a|nos gustar[ií]a|podr[ií]a[sn]?|favor de|por favor|necesitamos|requerimos|could you|can you|please|we need|we would like)\b/i;

// Las líneas cortadas de un correo se unen por párrafo; luego se parte en frases.
const frases = (texto: string): string[] => texto.replace(/\r\n?/g, "\n").replace(/https?:\/\/\S+/g, "").split(/\n\s*\n/)
  .flatMap((par) => par.replace(/\s+/g, " ").trim().split(/(?<=[.!?])\s+/)).map(sinSaludos).filter((f) => f.replace(/[\s.!?,]/g, ""));

// REQ-11421: la primera frase útil del correo (sin saludo, cortesías ni enlaces), en una línea.
export function resumenUnaLinea(texto: string): string {
  const todas = frases(texto);
  const util = todas.find((f) => !CORTESIA.test(f)) ?? todas[0];
  return util ? corta(util) : "(sin texto; revisa el correo)";
}

// REQ-12201: para el resumen diario vale más lo que pide que su primera frase.
export function loQuePide(texto: string): string {
  const pide = frases(texto).find((f) => PIDE.test(f) && !CORTESIA.test(f));
  return pide ? corta(pide) : resumenUnaLinea(texto);
}

// REQ-11421, REQ-11839: el aviso al PO.
// REQ-11593: con `proveedorId`, el aviso lleva botones (cerrar en la ficha, dejarlas abiertas, ver estado).
// REQ-11671 (Adri 19-12-2026 «No es verdad»: llegaba un bloque de 10 líneas sin botones): con opciones, el WhatsApp lleva
// un resumen de 2 líneas (`whatsapp`) y el detalle queda en el correo y en «Ver estado».
export function avisoRespuesta(d: { proveedor: string; texto: string; propuesta: PropuestaCierre; proveedorId?: string }): { asunto: string; texto: string; opciones?: OpcionPO[]; whatsapp?: string } {
  const { contestadas, abiertas } = d.propuesta;
  const medias = d.propuesta.aMedias ?? [];
  const sinMedias = abiertas.filter((p) => !medias.some((m) => m.id === p.id));
  const pregunta = /\?/.test(d.texto.replace(/https?:\/\/\S+/g, ""));
  const hacer: string[] = [];
  if (contestadas.length) hacer.push(`revisa y cierra en la ficha del proveedor: ${contestadas.map(nombre).join("; ")}.`);
  else if (medias.length) hacer.push(`revisa en la ficha del proveedor; contestó a medias: ${medias.map(nombre).join("; ")}.`);
  if (pregunta) hacer.push(contestadas.length || medias.length ? "y contéstale lo que pregunta." : "contéstale lo que pregunta.");
  if (!hacer.length) hacer.push("dime si le contesto o lo dejas así.");
  const lineas = [`${d.proveedor} respondió: ${resumenUnaLinea(d.texto)}`, `Qué hacer: ${hacer.join(" ")}`];
  if (contestadas.length && medias.length) lineas.push(`Contestó a medias: ${medias.map(nombre).join("; ")}.`);
  if (sinMedias.length) lineas.push(`${sinMedias.length === 1 ? "Sigue abierta" : "Siguen abiertas"}: ${sinMedias.map(nombre).join("; ")}.`);
  const opciones = d.proveedorId ? opcionesRespuesta({ proveedorId: d.proveedorId, proveedor: d.proveedor, contestadas }) : [];
  if (!opciones.length) return { asunto: `${d.proveedor} respondió`, texto: lineas.join("\n") };
  const quedan = sinMedias.filter((p) => !contestadas.some((c) => c.id === p.id));
  const n = (k: number, uno: string, varios: string) => `${k} ${k === 1 ? uno : varios}`;
  // REQ-11795, REQ-11839: se cita lo que pregunta o pide, no solo que lo hace.
  const resumen = resumenUnaLinea(d.texto);
  const suya = frases(d.texto).find((f) => PIDE.test(f) && corta(f) !== resumen);
  const partes = [contestadas.length ? `contestó ${n(contestadas.length, "pregunta", "preguntas")}` : "", medias.length ? `${medias.length} a medias` : "",
    quedan.length ? `${n(quedan.length, "sigue abierta", "siguen abiertas")}` : "", suya ? `te ${suya.includes("?") ? "pregunta" : "pide"}: «${corta(suya)}»` : pregunta ? "te hace una pregunta" : ""].filter(Boolean);
  const whatsapp = `${d.proveedor} respondió: ${resumen}\n${partes.length ? `${partes.join(", ")}. ` : ""}¿Qué hago?`;
  return { asunto: `${d.proveedor} respondió`, texto: lineas.join("\n"), opciones, whatsapp };
}
