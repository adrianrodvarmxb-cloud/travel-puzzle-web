// I/O · REQ-1293, REQ-1294: la revisión diaria de Mila (recordatorios, «sin respuesta», reintentos y la tanda de nuevos).
// REQ-10693 (PO, 15 nov 2026): Mila NUNCA envía directo. Cada correo queda como borrador con envío programado dentro del
// horario del proveedor (5:00–16:00 de su hora; si ya pasó, 5:00 del siguiente día hábil; `proximoEnvio`) y el PO recibe
// el enlace de Gmail; sin buzón de borradores, el correo se detiene.
import { aplicarEvento } from "./lib/etapas";
import { siguienteAccion } from "./lib/seguimiento";
import { tandaDelDia } from "./lib/tandas";
import { armarCorreo, rellenar, type Correo } from "./lib/correo";
import { plantilla, type TipoCorreo } from "./lib/plantillas";
import type { ProveedorFila, ProveedoresRepo } from "./repository";
import { numerar } from "./lib/integracion";
import { pedidosDeAlta, type TipoProveedor } from "./lib/checklist";
import { puedeEscribir } from "./lib/choques";
import { fechaLocal } from "./lib/horario";
import { apartarEnvio, consultar, type Apartado } from "./lib/consulta";
import { abiertas, textoRecordatorio } from "./lib/preguntas";
import { SIN_BUZON, proximoEnvio, type BorradorProgramado } from "./lib/programacion";
import { codigoBorrador, contextoSeguimiento, nombresRecibidos } from "./lib/aprobacion-whatsapp"; // REQ-11156
import { textoExpediente } from "./lib/expediente"; // REQ-11296
import type { Expedientes } from "./expediente"; // REQ-11296
import { canalAutorizado, textoCanal } from "./lib/canales"; // REQ-11302
import { contextoRecordatorio, decidirRecordatorio, textoCancelado } from "./lib/recordatorio"; // REQ-11286
import { pedidoDePregunta, pedidosDeCorreo, porRepetir, reglaA6, textoAvisoA6, yaRespondido, type Evaluacion, type MensajeHilo } from "./lib/ya-respondido"; // REQ-11287
import type { RecordatoriosRepo } from "./recordatorio-repo";

// REQ-3430: lista privada compartida con la revisión cada 6 h (opcional para no romper usos actuales; en producción la arma deps.ts).
export interface ContactoCompartido { listar: (proveedorId: string) => Promise<Apartado[]>; apartar: (a: Apartado) => Promise<void> }
export interface DepsDiario {
  repo: ProveedoresRepo;
  /** REQ-10693: ya no se usa para proveedores (nunca se envía directo); queda por compatibilidad con otros usos. */
  enviar?: (c: Correo) => Promise<string>;
  /** REQ-10693: deja el correo en la bandeja de borradores programados (/admin/borradores) y devuelve su id y enlace; la bandeja avisa al PO. */
  borrador?: (c: Correo, p: { proveedorId: string; proveedor: string; tipo: string; enviarEn: string; zonaHoraria?: string; aprobacion?: { contexto: string; idioma: string; bloqueos?: string[] /* REQ-11302 */ } }) => Promise<BorradorProgramado>;
  hoy: string; log?: (m: string) => void; contacto?: ContactoCompartido;
  /** REQ-11251: firma del método de Adri por proveedor (modo «whatsapp»); sin esto, la de Mila. */
  firma?: (proveedorId: string, idioma: string) => string;
  /** REQ-11296: el expediente del proveedor en R2 (se cita en «Lo que revisé») y su bitácora (se anota cada borrador). */
  expedientes?: Pick<Expedientes, "expediente" | "bitacora" | "anotar">;
  /** REQ-11286, REQ-11287: hilo del proveedor y recordatorio con fecha (migración 0042). Opcional: sin esto, todo sigue igual. */
  recordatorios?: RecordatoriosRepo;
  /** REQ-11286, REQ-11287 (regla A6): aviso al PO cuando el proveedor contestó y no hay recordatorio. Opcional (DIP). */
  avisarPO?: (asunto: string, texto: string) => Promise<void>;
}
// REQ-1297: «porPresentar» = los proveedores de la tanda del día cuyo primer correo manda Adri (Mila no lo envía).
// REQ-1669: «detenidos» = proveedores a los que tocaba escribir y no se escribió, con el motivo.
// REQ-10693: «enviados» cuenta borradores programados (no envíos directos); «borradores» trae su enlace y su hora.
// REQ-11286: «avisos» = lo que se le avisó al PO sobre recordatorios con fecha (cancelados, A6, A7); solo sale si hubo alguno.
export interface Reporte { enviados: number; sinRespuesta: number; errores: string[]; porPresentar: string[]; detenidos: string[]; borradores: { proveedor: string; tipo: string; enviarEn: string; enlace: string }[]; avisos?: string[] }

/** REQ-11286, REQ-11287: lo que el recordatorio sabe del hilo: mensajes, la matriz «ya respondido» y el renglón para el PO. */
interface Extra { mensajes?: MensajeHilo[]; repetir?: Evaluacion[]; contexto?: string }

const fechaCorta = (iso?: string) => (iso ? iso.slice(0, 10) : undefined);

async function mandar(p0: ProveedorFila, tipo: TipoCorreo, deps: DepsDiario, r: Reporte, extra: Extra = {}): Promise<boolean> {
  // REQ-11287: el recordatorio no repite lo que el proveedor ya contestó (matriz «ya respondido», conservadora): de las
  // preguntas abiertas se quitan solo las «contestadas»; las «a medias» y «sin contestar» se repiten. Sin hilo, igual que hoy.
  const p = tipo === "recordatorio" && extra.mensajes?.length ? sinContestadas(p0, extra.mensajes) : p0;
  // REQ-1665: solo lo que falta de la lista de alta.
  const clase = (["dmc", "plataforma", "api"].includes(p.tipo) ? p.tipo : "dmc") as TipoProveedor;
  const datos = { pedidos: numerar(pedidosDeAlta({ tipo: clase, integracion: p.integracion, cobro: p.cobro, idioma: p.idioma, recibidos: p.checklist ?? [] })),
    pendientes: undefined as string | undefined, contacto: p.contacto, proveedor: p.nombre, destinos: p.destinos, asunto: p.ultimoAsunto ?? `Travel Puzzle · ${p.nombre}`, fecha: fechaCorta(p.ultimoNuestro), tema: p.destinos ? `trabajar juntos en ${p.destinos}` : undefined };
  // REQ-1665: el recordatorio recuerda lo que falta (sin lista, la línea no sale).
  if (tipo === "recordatorio" && datos.pedidos) datos.pendientes = `${p.idioma === "en" ? "What we still need:" : "Lo que nos falta:"}\n${datos.pedidos}`;
  // REQ-10732 (plan REQ-3457, G1-A): con preguntas abiertas, el recordatorio pide primero lo que desbloquea vender (hasta 5 puntos por tema)
  // y abajo «Para cerrar el alta» en 2 o 3 líneas. Sin preguntas, el texto es el de hoy (REQ-1665).
  if (tipo === "recordatorio" && abiertas(p.preguntas ?? []).length > 0) {
    const en = p.idioma === "en";
    const rec = textoRecordatorio({ preguntas: p.preguntas ?? [], idioma: p.idioma, alta: pedidosDeAlta({ tipo: clase, integracion: p.integracion, cobro: p.cobro, idioma: p.idioma, recibidos: p.checklist ?? [] }) });
    datos.pendientes = [
      en ? "What would help us move forward:" : "Lo que nos ayudaría a avanzar:",
      ...rec.arriba.map((x, i) => `${i + 1}. ${x}`),
      ...(rec.cierre.length ? [en ? "To complete onboarding:" : "Para cerrar el alta:", ...rec.cierre.map((x) => `- ${x}`)] : []),
    ].join("\n");
  }
  // REQ-11287: sin preguntas en la ficha, el recordatorio con fecha repite solo los puntos numerados de nuestro último correo
  // que siguen «sin contestar» o «a medias», en el mismo orden (método de Adri: «Para cerrar, solo necesitamos:»).
  if (tipo === "recordatorio" && abiertas(p.preguntas ?? []).length === 0 && extra.repetir?.length) {
    const en = p.idioma === "en";
    datos.pendientes = [en ? "To close, we only need:" : "Para cerrar, solo necesitamos:", ...extra.repetir.map((e, i) => `${i + 1}. ${e.pedido.textos[0]}`)].join("\n");
  }
  const t = plantilla(tipo, p.idioma, datos);
  const correo = armarCorreo({ para: p.correos.filter((x) => !p.correosInvalidos.map((y) => y.toLowerCase()).includes(x.toLowerCase())), // REQ-1565
    asunto: rellenar(t.asunto, datos), cuerpo: rellenar(t.cuerpo, datos), idioma: p.idioma, inReplyTo: tipo === "recordatorio" ? p.hiloId ?? undefined : undefined /* REQ-11291: la cadena completa del hilo */, firma: deps.firma?.(p.id, p.idioma) });
  if (!correo) return false;
  // REQ-10693: nunca directo. Borrador programado al siguiente día hábil a las 5:00 CDMX; el PO recibe el enlace.
  if (!deps.borrador) throw new Error(SIN_BUZON);
  const enviarEn = proximoEnvio(deps.hoy, p.zonaHoraria);
  // REQ-11156: lo que Mila revisó (pendientes, respuestas, documentos), en español para Adri; la bandeja lo usa en modo «whatsapp».
  let contexto = contextoSeguimiento({ preguntas: p.preguntas ?? [], recibidos: nombresRecibidos(p.checklist ?? []), ultimoSuyo: p.ultimoSuyo, ultimoNuestro: p.ultimoNuestro,
    faltan: pedidosDeAlta({ tipo: clase, integracion: p.integracion, cobro: p.cobro, idioma: "es", recibidos: p.checklist ?? [] }) })
    + (extra.contexto ? `\n${extra.contexto}` : ""); // REQ-11286
  // REQ-11296: cita el expediente (pendientes abiertos, lo ya entregado y la última entrada). Si no está en R2 o R2 falla,
  // sigue como hoy y lo dice en el aviso.
  let exp: Awaited<ReturnType<Expedientes["expediente"]>> = null;
  if (deps.expedientes) {
    const [e, bit] = await Promise.all([deps.expedientes.expediente(p.id).catch(() => "error" as const), deps.expedientes.bitacora(p.id).catch(() => [])]);
    exp = e;
    contexto = `${contexto}\n${textoExpediente(exp, bit)}`;
  }
  // REQ-11302: el seguimiento solo va a los canales autorizados (convenio firmado o lo acordado en el hilo); si no, el
  // aviso lo dice y el «sí» no lo manda. Sin expediente, bloquea.
  const canal = canalAutorizado({ expediente: exp, proceso: "seguimiento", para: correo.to, cc: correo.cc });
  contexto = `${contexto}\n${textoCanal(canal, "seguimiento", exp)}`;
  const b = await deps.borrador(correo, { proveedorId: p.id, proveedor: p.nombre, tipo, enviarEn, zonaHoraria: p.zonaHoraria, aprobacion: { contexto, idioma: p.idioma, bloqueos: canal.ok ? [] : canal.bloqueos } });
  await deps.repo.registrarMensaje({ id: b.id, proveedorId: p.id, direccion: "salida", asunto: correo.subject, resumen: `[borrador programado ${enviarEn}] ${correo.text}`, fecha: enviarEn, tipo });
  // El seguimiento cuenta desde la hora programada (si el PO lo borra, el siguiente ciclo vuelve a proponerlo).
  const s = aplicarEvento(p, "enviamos", enviarEn, tipo === "recordatorio");
  await deps.repo.guardarEstado(p.id, { ...s, ultimoAsunto: correo.subject }, deps.hoy);
  r.borradores.push({ proveedor: p.nombre, tipo, enviarEn, enlace: b.enlace });
  // REQ-11296: queda en la bitácora del expediente (solo agregar); un fallo de R2 no tumba la revisión.
  await deps.expedientes?.anotar(p.id, { fecha: deps.hoy, fuente: codigoBorrador(b.id), resumen: `Borrador de ${tipo} creado: «${correo.subject}», programado ${enviarEn}` }).catch(() => false);
  return true;
}

/** REQ-11287: quita de las preguntas abiertas las que el hilo ya contestó (solo «contestado»; nunca las cierra en la ficha). */
function sinContestadas(p: ProveedorFila, mensajes: MensajeHilo[]): ProveedorFila {
  const ev = yaRespondido(abiertas(p.preguntas ?? []).map(pedidoDePregunta), mensajes);
  const ya = new Set(ev.filter((e) => e.estado === "contestado").map((e) => e.pedido.id));
  return ya.size ? { ...p, preguntas: (p.preguntas ?? []).filter((q) => !ya.has(q.id)) } : p;
}

/** REQ-11287: renglones de la matriz para el PO (en español). */
function contextoMatriz(ev: Evaluacion[]): string {
  const de = (e: EstadoMatriz) => ev.filter((x) => x.estado === e).map((x) => x.pedido.textos[0].replace(/\.$/, ""));
  const out: string[] = [];
  for (const [e, t] of [["sin_contestar", "Sin contestar"], ["a_medias", "A medias"], ["contestado", "Ya contestado (no se repite)"]] as const) {
    const l = de(e);
    if (l.length) out.push(`• ${t} (${l.length}): ${l.join("; ")}`);
  }
  return out.join("\n");
}
type EstadoMatriz = Evaluacion["estado"];

export async function revisionDiaria(deps: DepsDiario): Promise<Reporte> {
  const r: Reporte = { enviados: 0, sinRespuesta: 0, errores: [], porPresentar: [], detenidos: [], borradores: [] };
  const todos = (await deps.repo.todos()).filter((p) => !p.bloqueado && p.correos.some((x) => !p.correosInvalidos.includes(x))); // REQ-1565
  const avisar = async (p: ProveedorFila, asunto: string, texto: string) => {
    (r.avisos ??= []).push(`${p.id}: ${asunto}`);
    await deps.avisarPO?.(asunto, texto).catch((e) => deps.log?.(`[recordatorio] no se avisó al PO: ${(e as Error).message}`));
  };
  const hilo = async (p: ProveedorFila) => (deps.recordatorios ? await deps.recordatorios.mensajesDe(p.id).catch(() => [] as MensajeHilo[]) : []);
  const quitar = async (p: ProveedorFila, motivo: string) => {
    await deps.recordatorios?.fijar(p.id, null, motivo, deps.hoy).catch((e) => deps.log?.(`[recordatorio] no se quitó (${p.id}): ${(e as Error).message}`));
  };
  const intentar = async (p: ProveedorFila, tipo: TipoCorreo, extra: Extra = {}): Promise<boolean> => {
    const permiso = puedeEscribir({ bloqueos: p.bloqueos ?? {}, hiloId: p.hiloId }); // REQ-1669
    if (!permiso.ok) { r.detenidos.push(`${p.id}: ${permiso.motivo}`); return false; }
    if (!deps.borrador) { r.detenidos.push(`${p.id}: ${SIN_BUZON}`); return false; } // REQ-10693
    // REQ-11287 (regla A6): si el último mensaje del hilo es del proveedor, no hay recordatorio.
    if (tipo === "recordatorio" && !extra.mensajes && deps.recordatorios) {
      extra = { ...extra, mensajes: await hilo(p) };
      if (!reglaA6(extra.mensajes ?? []).recordar) { r.detenidos.push(`${p.id}: A6, el último mensaje del hilo es del proveedor`); return false; }
    }
    // REQ-3430: antes de enviar, consulta a la revisión cada 6 h; si no puede leer la lista, no envía.
    if (deps.contacto) {
      const lista = await deps.contacto.listar(p.id).catch(() => null);
      const d = consultar(lista, "mila", p.id, deps.hoy);
      if (!d.ok) { r.detenidos.push(`${p.id}: ${d.motivo}`); return false; }
    }
    try {
      if (await mandar(p, tipo, deps, r, extra)) { r.enviados++; await deps.contacto?.apartar(apartarEnvio("mila", p.id, deps.hoy)); return true; } // REQ-3430
    } catch (e) { r.errores.push(`${p.id}: ${(e as Error).message}`); }
    return false;
  };
  // REQ-11286: el recordatorio con fecha que fijó el PO. Devuelve true si ya decidió todo lo de este proveedor hoy.
  const conFecha = async (p: ProveedorFila, hoyLocal: string, a: ReturnType<typeof siguienteAccion>): Promise<boolean> => {
    if (!p.recordarEl) return false; // sin fecha: todo sigue igual que hoy
    const d = decidirRecordatorio({ recordarEl: p.recordarEl, ultimoNuestro: p.ultimoNuestro, ultimoSuyo: p.ultimoSuyo }, hoyLocal);
    if (d.accion === "cancelar") { // se cancela solo: el proveedor escribió después de nuestro último correo (A6)
      await quitar(p, d.motivo);
      const a6 = reglaA6(await hilo(p));
      await avisar(p, `${p.nombre}: recordatorio cancelado (contestó)`, a6.recordar ? textoCancelado({ proveedor: p.nombre, recordarEl: p.recordarEl })
        : `${textoCancelado({ proveedor: p.nombre, recordarEl: p.recordarEl })}\n\n${textoAvisoA6({ proveedor: p.nombre, ...a6 })}`);
      return false;
    }
    if (d.accion === "cumplido") { await quitar(p, "cumplido: ya le escribimos en la fecha"); return false; }
    if (d.accion === "esperar") return a === "recordatorio"; // la fecha del PO reemplaza el recordatorio de 5/10 días
    if (d.accion !== "toca") return false;
    const mensajes = await hilo(p);
    const a6 = reglaA6(mensajes);
    if (!a6.recordar) { // REQ-11287, A6: el último mensaje es suyo → sin recordatorio; aviso al PO con lo que dijo
      await quitar(p, "contestó");
      await avisar(p, `${p.nombre}: contestó, sin recordatorio`, textoAvisoA6({ proveedor: p.nombre, ...a6 }));
      return true;
    }
    // REQ-11287: la matriz sale de las preguntas abiertas de la ficha o, sin ellas, de los puntos numerados de nuestro último correo.
    const nuestro = [...mensajes].reverse().find((m) => m.direccion === "salida");
    const pedidos = abiertas(p.preguntas ?? []).length ? abiertas(p.preguntas ?? []).map(pedidoDePregunta) : pedidosDeCorreo(nuestro?.texto ?? "", nuestro?.fecha.slice(0, 10));
    const ev = yaRespondido(pedidos, mensajes);
    if (pedidos.length && porRepetir(ev).length === 0) { // regla A7: ya respondió todo → sin borrador, solo aviso
      await quitar(p, "ya respondió todo");
      await avisar(p, `${p.nombre}: ya respondió todo`, `${p.nombre} ya contestó todo lo que le pedimos; no hay recordatorio.\n${contextoMatriz(ev)}`);
      return true;
    }
    const contexto = [contextoRecordatorio({ recordarEl: p.recordarEl, motivo: p.recordarMotivo, ultimoNuestro: p.ultimoNuestro }), contextoMatriz(ev)].filter(Boolean).join("\n");
    if (await intentar(p, "recordatorio", { mensajes, repetir: porRepetir(ev), contexto })) await quitar(p, `borrador ${fechaCorta(deps.hoy)}`);
    return true;
  };
  for (const p of todos) {
    // REQ-1566: los días se cuentan con el calendario del proveedor. REQ-10693: la hora de envío la decide el borrador
    // programado (5:00–16:00 del proveedor; si no, 5:00 del siguiente día hábil), así que la revisión decide a cualquier hora.
    const local = { ...p, ultimoNuestro: p.ultimoNuestro && fechaLocal(p.ultimoNuestro, p.zonaHoraria), ultimoSuyo: p.ultimoSuyo && fechaLocal(p.ultimoSuyo, p.zonaHoraria),
      sinRespuestaDesde: p.sinRespuestaDesde && fechaLocal(p.sinRespuestaDesde, p.zonaHoraria) };
    const a = siguienteAccion(local, fechaLocal(deps.hoy, p.zonaHoraria));
    if (await conFecha(p, fechaLocal(deps.hoy, p.zonaHoraria), a)) continue; // REQ-11286
    if (a === "recordatorio") await intentar(p, "recordatorio");
    else if (a === "reintento") await intentar(p, "reintento");
    else if (a === "marcar_sin_respuesta") { await deps.repo.guardarEstado(p.id, aplicarEvento(p, "sin_respuesta", deps.hoy), deps.hoy); r.sinRespuesta++; }
  }
  r.porPresentar = tandaDelDia(todos);
  return r;
}
