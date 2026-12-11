// Puro · REQ-11156 (PO, 5-12-2026 y 11-12-2026): Mila redacta el seguimiento a cada proveedor, se lo manda a Adri por
// WhatsApp con lo que revisó (pendientes, respuestas, documentos) y el correo completo, y solo sale con su «sí B-…».
// Como los referentes (GetYourGuide, Viator): el socio nunca recibe un mensaje que el responsable no aprobó.
// Sin red, sin base, sin reloj.
import type { Borrador } from "./borradores";
import { abiertas, type Pregunta } from "./preguntas";

/** WhatsApp acepta 4,096 caracteres por texto; se deja margen. */
export const MAX_AVISO = 3_900;

/** REQ-11156: código corto que Adri escribe en WhatsApp («sí B-3F2A9C»). */
export const codigoBorrador = (id: string) => `B-${id.replace(/-/g, "").slice(0, 6).toUpperCase()}`;

export type ComandoBorrador = { accion: "enviar" | "cancelar"; codigo: string };

const ENVIAR = /^(s[ií]|manda|m[aá]ndalo|env[ií]a|env[ií]alo|ok)$/i;
const CANCELAR = /^(no|cancela|canc[eé]lalo)$/i;

/** REQ-11156: lee «sí B-XXXXXX» / «no B-XXXXXX». Sin código no es comando: un «sí» suelto nunca manda nada. */
export function leerComandoBorrador(texto: string): ComandoBorrador | null {
  const m = /^\s*([a-záéíóú]+)\s+(b-[a-z0-9]{6})\s*[.!]?\s*$/i.exec(texto ?? "");
  if (!m) return null;
  const codigo = m[2].toUpperCase();
  if (ENVIAR.test(m[1])) return { accion: "enviar", codigo };
  if (CANCELAR.test(m[1])) return { accion: "cancelar", codigo };
  return null;
}

/** REQ-11156: el borrador «programado» con ese código; con cero o dos coincidencias no hace nada. */
export function buscarPorCodigo(lista: readonly Borrador[], codigo: string): { ok: true; borrador: Borrador } | { ok: false; motivo: string } {
  const hallados = lista.filter((b) => b.estado === "programado" && codigoBorrador(b.id) === codigo);
  if (hallados.length === 1) return { ok: true, borrador: hallados[0] };
  if (hallados.length > 1) return { ok: false, motivo: `Hay dos borradores con ${codigo}; decídelo en el panel.` };
  return { ok: false, motivo: `No encontré un borrador pendiente con ${codigo} (quizá ya salió o se canceló).` };
}

export interface DatosContexto {
  preguntas: readonly Pregunta[];
  /** Puntos de alta ya recibidos (texto en español). */
  recibidos: readonly string[];
  /** Puntos de alta que faltan (texto en español). */
  faltan: readonly string[];
  ultimoSuyo?: string;
  ultimoNuestro?: string;
}

const lista = (xs: readonly string[]) => `${xs.map((x) => x.trim().replace(/\.$/, "")).join("; ")}.`;
const dia = (iso?: string) => (iso ? iso.slice(0, 10) : undefined);

/** REQ-11156: lo que Mila revisó antes de escribir, siempre en español para Adri (regla del 5-12-2026, punto 3). */
export function contextoSeguimiento(d: DatosContexto): string {
  const pend = abiertas(d.preguntas);
  const cerradas = d.preguntas.filter((p) => p.cerrada).length;
  const out = ["Lo que revisé:"];
  out.push(pend.length ? `• Pendientes (${pend.length}): ${lista(pend.map((p) => p.es))}` : "• Pendientes: ninguna pregunta abierta.");
  if (cerradas) out.push(`• Ya contestadas (${cerradas}): no se vuelven a preguntar.`);
  const suyo = dia(d.ultimoSuyo), nuestro = dia(d.ultimoNuestro);
  out.push(suyo ? `• Su última respuesta: ${suyo}${nuestro ? ` (nuestro último correo: ${nuestro})` : ""}.` : "• Su última respuesta: no ha contestado.");
  out.push(d.recibidos.length ? `• Documentos recibidos (${d.recibidos.length}): ${lista(d.recibidos)}` : "• Documentos recibidos: ninguno.");
  if (d.faltan.length) out.push(`• Falta para el alta (${d.faltan.length}): ${lista(d.faltan)}`);
  return out.join("\n");
}

/** REQ-11156: el WhatsApp que recibe Adri. Nunca dice que ya salió: sale solo con su «sí». */
export function avisoParaAprobar(a: { borrador: Pick<Borrador, "id" | "tipo" | "para" | "asunto" | "texto">; proveedor: string; idioma: string; contexto: string; enlace: string; bloqueos?: string[] /* REQ-11251 */ }): string {
  const codigo = codigoBorrador(a.borrador.id);
  const cabeza = [`Seguimiento a ${a.proveedor} (${a.borrador.tipo}) · ${codigo}`, `Para: ${a.borrador.para.join(", ")}`, `Asunto: ${a.borrador.asunto}`, "", a.contexto, "",
    `El correo (${a.idioma === "en" ? "en inglés" : "en español"}):`].join("\n");
  // REQ-11251: si rompe el método (decisión pendiente, abogado, netos, montos…), no se puede aprobar hasta editarlo.
  const pie = a.bloqueos?.length
    ? ["", `No se puede aprobar todavía: ${a.bloqueos.join("; ")}.`, `Edítalo en el panel o responde «no ${codigo}»: ${a.enlace}`].join("\n")
    : ["", "No sale hasta que me digas.", `Responde «sí ${codigo}» para enviarlo o «no ${codigo}» para no mandarlo.`, `Para editarlo: ${a.enlace}`].join("\n");
  const cabe = MAX_AVISO - cabeza.length - pie.length - 2;
  const COLA = "\n… (sigue en el panel)";
  const cuerpo = a.borrador.texto.length <= cabe ? a.borrador.texto : `${a.borrador.texto.slice(0, Math.max(0, cabe - COLA.length)).trimEnd()}${COLA}`;
  return `${cabeza}\n${cuerpo}\n${pie}`;
}

/** REQ-11156: nombre corto en español de cada punto de alta ya recibido (ids de `checklist`, REQ-1665). */
const RECIBIDO: Record<string, string> = { integracion: "Integración", cobro: "Forma de cobro", tarifas: "Tarifario", cancelacion: "Política de cancelación",
  operacion: "Contacto de operación", legal: "Datos legales", acuerdo: "Acuerdo", contenido: "Fotos y descripciones", datos: "Datos del viajero" };
export const nombresRecibidos = (ids: readonly string[]): string[] => [...new Set(ids.map((id) => RECIBIDO[id] ?? id))];
