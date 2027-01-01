// I/O · REQ-1291, REQ-1296: procesa un correo que llega a comercial@ (copia del reenvío de cPanel).
import type { OpcionPO } from "./lib/decision-po"; // REQ-11593
import { marcarRecibidos, puntosDeDocumento } from "./lib/checklist";
import { aplicarEvento } from "./lib/etapas";
import { BLOQUEADOS, proveedorDeCorreo } from "./lib/identificar";
import { rutaDocumento } from "./lib/documentos";
import { tipoEntrante, direccionesRebotadas, autenticacionFallida, autenticadoComo, respondeA } from "./lib/clasificar";
import { abiertas, proponerCierres, textoPropuestaCierre } from "./lib/preguntas"; // REQ-10811
import { esBoletin, referenciasDe, senalesMasivo } from "./lib/boletin"; // REQ-11421
import { avisoRespuesta } from "./lib/aviso-respuesta"; // REQ-11421
import { MARCA_GMAIL } from "./lib/gmail"; // REQ-11295
import { cadenaEntrante, ultimoDelHilo } from "./lib/hilo"; // REQ-11291
import type { ProveedorFila, ProveedoresRepo } from "./repository";
import type { Anotar } from "./expediente"; // REQ-11296

export interface CorreoEntrante {
  messageId: string; fecha: string; de: string; para: string[]; cc: string[]; asunto: string; texto: string;
  adjuntos: { nombre: string; tipo: string; contenido: Uint8Array }[];
  encabezados?: Record<string, string>; // REQ-1565
  /** REQ-11295: el correo viene de la lectura de Gmail; su resumen lleva «[gmail]» (sin migración). */
  origen?: "gmail";
  /** REQ-11295: lo mandamos nosotros aunque el From no sea @travelpuzzle (p. ej. etiqueta SENT del buzón de Gmail). */
  deNosotros?: boolean;
  /** REQ-11295: un correo más viejo que el último de su lado solo entra al historial (con sus documentos): no mueve la
   * etapa, ni el hilo, ni revisa tarifas, ni propone cierres. Sin esto, todo es como hoy. */
  noRetroceder?: boolean;
}

export interface DepsEntrante {
  repo: ProveedoresRepo; subir: (ruta: string, contenido: Uint8Array, tipo: string) => Promise<void>; log?: (m: string) => void;
  /** REQ-1672: revisa si la respuesta avisa un cambio de tarifa (opcional; DIP). */
  tarifa?: (p: ProveedorFila, m: { messageId: string; asunto: string; texto: string }) => Promise<unknown>;
  /** REQ-10811 (G3-A): avisa al PO qué preguntas parecen contestadas; opcional (DIP). Nunca cierra preguntas. */
  avisarPO?: (asunto: string, texto: string, opciones?: OpcionPO[], textoWa?: string) => Promise<void>; // REQ-11593, REQ-11671
  /** REQ-12268: pone en español lo que se le cita al PO; opcional (DIP). */
  traducir?: (texto: string) => Promise<string>;
  /** REQ-11296: agrega «correo recibido» a la bitácora del expediente en R2; opcional (DIP). Un fallo no tumba el registro. */
  anotar?: Anotar;
  /**
   * REQ-11266: respuesta a una solicitud de reserva ([TP-…] en el asunto o en el hilo). Opcional (DIP); nunca confirma.
   * Solo se llama con correos del proveedor (no los nuestros, ni automáticos, ni con autenticación fallida).
   */
  reserva?: (m: { asunto: string; texto: string; inReplyTo: string | null; references: string[]; de: string }) => Promise<unknown>;
}

export type ResultadoEntrante = { estado: "duplicado" | "sin_proveedor" | "nuestro" } | { estado: "sospechoso"; proveedorId: string }
  | { estado: "automatica"; proveedorId: string } | { estado: "boletin"; proveedorId: string } /* REQ-11421 */ | { estado: "rebote"; proveedorId: string; correos: string[] } | { estado: "registrado"; proveedorId: string; documentos: number; fallidos: number; propuestas?: number /* REQ-10811 */; historico?: boolean /* REQ-11295 */ };

// REQ-12267: la fecha la pone quien escribe; una del futuro dejaría como «historia» todo lo que llegue después.
export function fechaRecibida(fecha: string | undefined, ahora = new Date()): string {
  const t = Date.parse(fecha ?? "");
  return new Date(Number.isNaN(t) ? ahora.getTime() : Math.min(t, ahora.getTime())).toISOString();
}

const INTERNO = /@(.+\.)?travelpuzzle\.com(\.mx)?$/i;

/**
 * REQ-11421: el aviso al PO de una respuesta sale con el texto nuevo (`avisoRespuesta`: «<Proveedor> respondió: …» y «Qué hacer: …»,
 * y nada si no hay qué hacer). Con `true` vuelve el texto anterior (`textoPropuestaCierre`, REQ-10811/REQ-11287), que avisaba
 * siempre. Se oculta de forma reversible (regla «no borrar código»).
 */
export const LEGACY_AVISO_PROPUESTA_CIERRE = false;

// REQ-11295: el texto que se guarda como resumen (los de Gmail, con su marca de origen).
const resumenDe = (c: CorreoEntrante) => (c.origen === "gmail" ? `${MARCA_GMAIL} ${c.texto}` : c.texto);

// REQ-11840: un remitente nuevo que contesta un hilo ya registrado (p. ej. otro contacto del proveedor) es de ese proveedor.
async function proveedorDelHilo(c: CorreoEntrante, proveedores: ProveedorFila[], repo: ProveedoresRepo): Promise<string | null> {
  if (!repo.proveedorDeMensaje || c.de.toLowerCase().split("@").some((x) => BLOQUEADOS.test(x.replace(/>$/, "")))) return null;
  for (const r of referenciasDe(c.encabezados).slice(-10).reverse()) {
    const id = await repo.proveedorDeMensaje(r);
    if (id && proveedores.some((p) => p.id === id && !p.bloqueado)) return id;
  }
  return null;
}

// REQ-12255: un aviso de rebote solo vale si cita un correo ya registrado (su Message-ID en los encabezados, el texto o el
// original adjunto); si no, cualquiera podría marcar como inválidas las direcciones de un proveedor.
async function proveedorDelRebote(c: CorreoEntrante, repo: ProveedoresRepo): Promise<string | null> {
  if (!repo.proveedorDeMensaje || autenticacionFallida(c.encabezados)) return null;
  const originales = c.adjuntos.filter((a) => /rfc822/i.test(a.tipo)).map((a) => new TextDecoder().decode(a.contenido));
  const citados = [c.texto, ...originales].flatMap((t) => t.match(/<[^<>\s]+@[^<>\s]+>/g) ?? []);
  for (const r of [...new Set([...referenciasDe(c.encabezados), ...citados])].slice(0, 20)) {
    const id = await repo.proveedorDeMensaje(r);
    if (id) return id;
  }
  return null;
}

export async function procesarEntrante(c: CorreoEntrante, deps: DepsEntrante): Promise<ResultadoEntrante> {
  if (await deps.repo.yaRegistrado(c.messageId)) return { estado: "duplicado" };
  const proveedores = await deps.repo.todos();
  const tipo = tipoEntrante(c);
  // REQ-1565: un rebote marca la dirección como inválida y no cambia la etapa.
  if (tipo === "rebote") {
    const deQuien = await proveedorDelRebote(c, deps.repo); // REQ-12255
    for (const p of proveedores.filter((x) => x.id === deQuien)) {
      const malas = direccionesRebotadas(c.texto, p.correos);
      if (!malas.length) continue;
      const invalidos = [...new Set([...p.correosInvalidos, ...malas])];
      await deps.repo.marcarInvalidos(p.id, invalidos, c.fecha);
      await deps.repo.registrarMensaje({ id: c.messageId, proveedorId: p.id, direccion: "entrada", asunto: c.asunto, resumen: resumenDe(c), fecha: c.fecha, tipo: "rebote" });
      deps.log?.(`[proveedores] rebotó ${malas.join(", ")} (${p.id})`);
      return { estado: "rebote", proveedorId: p.id, correos: malas };
    }
    return { estado: "sin_proveedor" };
  }
  // REQ-11266: antes de buscar al proveedor por dirección (el buzón de reservas puede no estar en sus correos de alta).
  // Un fallo aquí no tumba el registro del correo.
  // REQ-11421: un envío masivo que no responde a nada (boletín) tampoco se revisa como respuesta de reserva.
  const masivoSuelto = senalesMasivo(c).length > 0 && referenciasDe(c.encabezados).length === 0;
  if (deps.reserva && tipo !== "automatica" && !masivoSuelto && !INTERNO.test(c.de) && !autenticacionFallida(c.encabezados)) {
    const enc = Object.fromEntries(Object.entries(c.encabezados ?? {}).map(([k, v]) => [k.toLowerCase(), String(v)]));
    await deps.reserva({ de: c.de, asunto: c.asunto, texto: c.texto, inReplyTo: respondeA(c.encabezados), references: (enc.references ?? "").split(/\s+/).filter(Boolean) })
      .catch((e) => deps.log?.(`[reserva-proveedor] respuesta por correo: ${(e as Error).message}`));
  }
  // REQ-12255: nuestro dominio en el From solo cuenta autenticado. REQ-11295: el lector de Gmail ya lo trae resuelto.
  const deNosotros = c.deNosotros ?? (INTERNO.test(c.de) && autenticadoComo(c.de, c.encabezados));
  // REQ-12255: a quién va (To/Cc) solo decide en lo que mandamos nosotros; lo que llega se atribuye por quien lo manda o por su hilo.
  const id = proveedorDeCorreo(deNosotros ? [c.de, ...c.para, ...c.cc] : [c.de], proveedores) ?? (await proveedorDelHilo(c, proveedores, deps.repo));
  if (!id) return { estado: "sin_proveedor" };
  const p = proveedores.find((x) => x.id === id)!;
  // REQ-11421: un boletín del proveedor (señales de envío masivo y no contesta un hilo nuestro) queda en el historial como
  // «boletin»: sin cambiar etapa ni hilo, sin documentos, sin bitácora, sin tarifas y sin aviso al PO. Va antes de
  // «automatica» porque un boletín con «Precedence: bulk» caía ahí sin nombre propio. Los Message-ID a los que dice responder
  // se buscan entre los registrados (un correo nuestro leído de Gmail tiene Message-ID de gmail.com, no de travelpuzzle).
  if (!deNosotros && senalesMasivo(c).length) {
    const refs = referenciasDe(c.encabezados).slice(-10);
    const conocidos: string[] = [];
    for (const r of refs) if (await deps.repo.yaRegistrado(r)) conocidos.push(r);
    if (esBoletin(c, { hiloId: p.hiloId, conocidos })) {
      await deps.repo.registrarMensaje({ id: c.messageId, proveedorId: id, direccion: "entrada", asunto: c.asunto, resumen: resumenDe(c), fecha: c.fecha, tipo: "boletin" });
      deps.log?.(`[proveedores] boletín de ${id}: no cuenta como respuesta`);
      return { estado: "boletin", proveedorId: id };
    }
  }
  // REQ-1565: una respuesta automática queda en el historial, pero no cuenta como respuesta.
  if (!deNosotros && tipo === "automatica") {
    await deps.repo.registrarMensaje({ id: c.messageId, proveedorId: id, direccion: "entrada", asunto: c.asunto, resumen: resumenDe(c), fecha: c.fecha, tipo: "automatica" });
    return { estado: "automatica", proveedorId: id };
  }
  // REQ-11022: From posiblemente falsificado (SPF/DKIM/DMARC fallido) y fuera del hilo vigente del proveedor: queda en el
  // historial como «sospechoso», sin cambiar etapa, sin subir adjuntos y sin revisar tarifas. Solo vale `p.hiloId`
  // (lo fijan nuestros envíos y correos que pasaron); un mensaje sospechoso nunca lo fija, así no sirve de ancla.
  const hilo = respondeA(c.encabezados);
  if (!deNosotros && autenticacionFallida(c.encabezados) && !(hilo && p.hiloId && hilo === ultimoDelHilo(p.hiloId) /* REQ-11291: hiloId es la cadena; vale su último */)) {
    await deps.repo.registrarMensaje({ id: c.messageId, proveedorId: id, direccion: "entrada", asunto: c.asunto, resumen: resumenDe(c), fecha: c.fecha, tipo: "sospechoso" });
    deps.log?.(`[proveedores] correo sospechoso de ${c.de} (${id}): autenticación fallida`);
    return { estado: "sospechoso", proveedorId: id };
  }
  await deps.repo.registrarMensaje({ id: c.messageId, proveedorId: id, direccion: deNosotros ? "salida" : "entrada", asunto: c.asunto, resumen: resumenDe(c), fecha: c.fecha, tipo: deNosotros ? "manual" : "respuesta" });
  // REQ-11295: con `noRetroceder`, un correo más viejo que el último de su lado no regresa el estado.
  const ultimo = deNosotros ? p.ultimoNuestro : p.ultimoSuyo;
  const historico = !!c.noRetroceder && !!ultimo && c.fecha <= ultimo;
  if (!historico) {
    const s = aplicarEvento(p, deNosotros ? "enviamos" : "contestaron", c.fecha);
    await deps.repo.guardarEstado(id, { ...s, ultimoAsunto: c.asunto, hiloId: cadenaEntrante(p.hiloId, c.encabezados, c.messageId) /* REQ-11291 */ }, c.fecha);
  }
  if (deNosotros) return { estado: "nuestro" };
  let documentos = 0, fallidos = 0;
  const sinGuardar: string[] = []; // REQ-11994
  let recibidos = p.checklist ?? [];
  for (const a of c.adjuntos) {
    const ruta = rutaDocumento(id, c.fecha, a.nombre);
    if (!ruta) continue;
    try {
      await deps.subir(ruta, a.contenido, a.tipo);
      await deps.repo.registrarDocumento({ id: ruta, proveedorId: id, mensajeId: c.messageId, nombre: a.nombre, bytes: a.contenido.byteLength, fecha: c.fecha });
      documentos++;
      recibidos = marcarRecibidos(recibidos, puntosDeDocumento(a.nombre)); // REQ-1665
    } catch (e) { fallidos++; sinGuardar.push(a.nombre); deps.log?.(`[proveedores] no se subió ${a.nombre}: ${(e as Error).message}`); }
  }
  if (recibidos.length !== (p.checklist ?? []).length) await deps.repo.marcarChecklist(id, recibidos, c.fecha);
  // REQ-11296: el correo recibido queda en la bitácora del expediente (solo asunto y documentos; nunca el cuerpo).
  await deps.anotar?.(id, { fecha: c.fecha, fuente: c.messageId, resumen: `Correo recibido: «${c.asunto}»${documentos ? `, ${documentos} documento(s)` : ""}${sinGuardar.length ? `; no se pudo guardar ${sinGuardar.join(", ")}` : ""}` }).catch(() => false);
  if (historico) return { estado: "registrado", proveedorId: id, documentos, fallidos, historico: true }; // REQ-11295
  // REQ-1672: un fallo aquí no tumba el registro del correo.
  if (deps.tarifa) await deps.tarifa(p, { messageId: c.messageId, asunto: c.asunto, texto: c.texto }).catch((e) => deps.log?.(`[tarifas] ${(e as Error).message}`));
  // REQ-11287: la propuesta usa la matriz «ya respondido» (conservadora) y lleva lo que dijo el proveedor (regla A6).
  // REQ-10811 (plan REQ-3457, G3-A): con preguntas abiertas, Mila le propone al PO cuáles parecen contestadas. No cierra ninguna;
  // un fallo del aviso no tumba el registro del correo. Sin avisarPO o sin preguntas, el resultado es el de hoy (LSP).
  // REQ-11839 (PO 22-12-2026): se avisa toda respuesta de un proveedor, tenga o no preguntas abiertas.
  if (deps.avisarPO) {
    const propuesta = proponerCierres(p.preguntas ?? [], c.texto);
    // REQ-11421: aviso corto («<Proveedor> respondió: …» + «Qué hacer: …»); si no hay nada que hacer, no se avisa.
    const aviso = LEGACY_AVISO_PROPUESTA_CIERRE
      ? { asunto: `Respondió ${p.nombre}: preguntas de alta`, texto: textoPropuestaCierre({ proveedor: p.nombre, asunto: c.asunto, propuesta, loQueDijo: c.texto /* REQ-11287 (A6) */ }) }
      : avisoRespuesta({ proveedor: p.nombre, texto: deps.traducir ? await deps.traducir(c.texto) /* REQ-12268 */ : c.texto, propuesta, proveedorId: p.id /* REQ-11593 */ });
    // REQ-11994: el PO se entera del adjunto perdido.
    const perdido = sinGuardar.length ? `\nNo se pudo guardar: ${sinGuardar.join(", ")}. Ábrelo en el correo.` : "";
    if (aviso) await deps.avisarPO(aviso.asunto, aviso.texto + perdido, aviso.opciones, aviso.whatsapp && aviso.whatsapp + perdido).catch((e) => deps.log?.(`[preguntas] no se avisó al PO: ${(e as Error).message}`));
    if (abiertas(p.preguntas ?? []).length > 0) return { estado: "registrado", proveedorId: id, documentos, fallidos, propuestas: propuesta.contestadas.length };
  }
  return { estado: "registrado", proveedorId: id, documentos, fallidos };
}
