// I/O · REQ-11348, REQ-11349 y REQ-11352 (frente #1206): cuando el viajero cancela o pide otra fecha por Mila
// (src/agente/gestion.ts), la solicitud al proveedor se sincroniza y el proveedor se entera por su canal autorizado:
// - Cancelar: cada solicitud abierta queda 'vencida' con su enlace invalidado (ya no confirma ni cobra); una 'confirmada'
//   queda marcada como cancelada por el viajero. Se le escribe al proveedor en el hilo [TP-…] si ya la conocía.
// - Cambiar fecha: la solicitud abierta queda sin efecto y se pide una nueva con la fecha nueva (solicitarReserva); la
//   confirmada sigue en pie hasta que confirmen la nueva. Sin flujo de solicitud, se le escribe por su canal.
// - Nunca al correo comercial (Agency.email): sin canal autorizado (config inválida, como Exotic hoy) no sale nada y se avisa al PO.
// Aquí no se mueve dinero. Todo llega por parámetro (DIP).
import type { Correo } from "@/proveedores/lib/correo";
import { destinatariosReserva, diagnosticoConfigReserva } from "./lib/config";
import { alCancelar, armarAvisoGestion, avisoSinCanal, proveedorLaConoce, type CanalProveedor, type DatosAvisoGestion } from "./lib/gestion-cliente";
import { datosDeViaje } from "./lib/viaje";
import { folioReserva } from "./lib/solicitud";
import type { ReservasRepo, Solicitud } from "./repo";
import type { CambioFecha, ResultadoSolicitar } from "./solicitar";

export interface DepsGestionProveedor {
  repo: Pick<ReservasRepo, "todasDe" | "cambiar" | "viajeYProveedor">;
  ahora: Date;
  enviar: (c: Correo) => Promise<string>;
  avisarPO: (asunto: string, texto: string) => Promise<unknown>;
  /** REQ-12267: false si esa reserva ya pidió demasiados cambios de fecha hoy. */
  permitirCambio?: (ref: string) => Promise<boolean>;
  /** REQ-11349: pide la fecha nueva al proveedor (solicitarReserva con `cambio`). Sin ella, solo el correo por su canal. */
  solicitar?: (ref: string, cambio: CambioFecha) => Promise<ResultadoSolicitar>;
  log?: (m: string) => void;
}

export interface ResultadoProveedor {
  /** Qué pasó con las solicitudes guardadas de ese folio. */
  solicitudes: { invalidadas: number; confirmadas: number };
  /** avisado: se le escribió · pedido: salió (o espera el «sí B-…») una solicitud nueva con enlaces · sin_canal: no hay canal autorizado (se avisó al PO) · no_hace_falta: no la conocía · error: falló el envío (se avisó al PO). */
  proveedor: "avisado" | "pedido" | "sin_canal" | "no_hace_falta" | "error";
  motivo?: string;
}

export interface DatosGestion { viaje: string; fecha: string; hora?: string | null; status: string }

const avisar = (d: DepsGestionProveedor, a: { asunto: string; texto: string }) => d.avisarPO(a.asunto, a.texto).catch((e) => d.log?.(`[gestion-proveedor] aviso al PO: ${(e as Error).message}`));

/** REQ-11352: el canal: el de la solicitud que ya salió (mismo hilo) o el de la config de reservas válida (canal correo). */
async function canal(ref: string, filas: Solicitud[], d: DepsGestionProveedor): Promise<{ ok: true; c: CanalProveedor; proveedor: string } | { ok: false; motivo: string; proveedor: string }> {
  const salio = filas.find((r) => proveedorLaConoce(r.estado) && (r.detalle.para ?? []).length);
  if (salio) {
    return { ok: true, proveedor: salio.detalle.proveedor ?? salio.proveedorId, c: { proveedorId: salio.proveedorId, para: salio.detalle.para, cc: salio.detalle.cc ?? [],
      idioma: salio.detalle.idioma === "en" ? "en" : "es", saludo: salio.detalle.saludo ?? null, trato: salio.detalle.trato === "tu" ? "tu" : "usted", inReplyTo: salio.messageId } };
  }
  const datos = await d.repo.viajeYProveedor(ref);
  const nombre = String(datos?.proveedor?.nombre ?? "");
  if (!datos) return { ok: false, motivo: "no se encontró la solicitud del viaje", proveedor: nombre };
  const dx = diagnosticoConfigReserva(datos.proveedor);
  if (!dx.config) return { ok: false, motivo: `sin canal autorizado: ${dx.motivo}`, proveedor: nombre };
  if (dx.config.canalReserva !== "correo") return { ok: false, motivo: `su canal autorizado es ${dx.config.canalReserva}, no correo`, proveedor: nombre };
  const { para, cc } = destinatariosReserva(dx.config, datosDeViaje(datos.viaje).personas);
  if (!para.length) return { ok: false, motivo: "sin buzón de reservas", proveedor: nombre };
  return { ok: true, proveedor: nombre, c: { proveedorId: dx.config.proveedorId, para, cc, idioma: dx.config.idioma, saludo: dx.config.saludo, trato: dx.config.trato, inReplyTo: null } };
}

async function escribir(ref: string, filas: Solicitud[], a: DatosAvisoGestion, d: DepsGestionProveedor, nueva?: string): Promise<Pick<ResultadoProveedor, "proveedor" | "motivo">> {
  const k = await canal(ref, filas, d);
  const sinCanal = (motivo: string, proveedor: string) => avisar(d, avisoSinCanal({ tipo: a.tipo, folio: ref, viaje: a.viaje, proveedor, motivo, fecha: a.fecha, nueva }));
  if (!k.ok) { await sinCanal(k.motivo, k.proveedor); return { proveedor: "sin_canal", motivo: k.motivo }; }
  const correo = armarAvisoGestion(k.c, a);
  if (!correo) { await sinCanal("el correo no se pudo armar (destinatario bloqueado o texto con montos)", k.proveedor); return { proveedor: "sin_canal", motivo: "correo_invalido" }; }
  try {
    await d.enviar(correo);
    return { proveedor: "avisado" };
  } catch (e) {
    const m = (e as Error).message.slice(0, 120);
    await sinCanal(`falló el envío (${m})`, k.proveedor);
    return { proveedor: "error", motivo: m };
  }
}

/** REQ-11348: avisos al PO de los borradores del gate B que todavía no salen (que no los apruebe). */
async function borradoresPendientes(filas: Solicitud[], que: string, d: DepsGestionProveedor) {
  for (const r of filas.filter((x) => x.estado === "pendiente_aprobacion" && x.detalle.borradorId)) {
    await avisar(d, { asunto: `${folioReserva(r.ref)}: no apruebes el borrador`, texto: `El viajero ${que} por Mila. El borrador de la solicitud a ${r.detalle.proveedor ?? r.proveedorId} (${r.detalle.borradorId}) ya no debe salir: cancélalo en la bandeja.` });
  }
}

// REQ-11348, REQ-11352
export async function cancelarConProveedor(ref: string, p: DatosGestion & { pedirDevolucion: boolean }, d: DepsGestionProveedor): Promise<ResultadoProveedor> {
  const ahora = d.ahora.toISOString();
  const filas = await d.repo.todasDe(ref);
  const conoce = filas.some((r) => proveedorLaConoce(r.estado));
  const estabaPendiente = filas.some((r) => alCancelar(r.estado) === "invalidar" && proveedorLaConoce(r.estado));
  const out: ResultadoProveedor = { solicitudes: { invalidadas: 0, confirmadas: 0 }, proveedor: "no_hace_falta" };
  for (const r of filas) {
    const a = alCancelar(r.estado);
    if (a === "invalidar" && (await d.repo.cambiar(r.id, r.estado, { estado: "vencida", invalidarEnlace: true, detalle: { ...r.detalle, canceladaPorCliente: ahora } }, ahora))) out.solicitudes.invalidadas++;
    if (a === "confirmada" && (await d.repo.cambiar(r.id, "confirmada", { detalle: { ...r.detalle, canceladaPorCliente: ahora } }, ahora))) out.solicitudes.confirmadas++;
  }
  await borradoresPendientes(filas, "canceló", d);
  // Ya la conocía (salió la solicitud) o, sin solicitud guardada, la reserva estaba retenida o pagada (la pidió el equipo).
  if (!conoce && !(filas.length === 0 && (p.status === "paid" || p.pedirDevolucion))) return out;
  return { ...out, ...(await escribir(ref, filas, { tipo: "cancelacion", ref, viaje: p.viaje, fecha: p.fecha, hora: p.hora, estabaPendiente, pedirDevolucion: p.pedirDevolucion }, d)) };
}

const PIDIO = new Set<ResultadoSolicitar>(["enviada", "borrador"]);
/** Resultados en que solicitarReserva ya le avisó al PO por qué no salió. */
const YA_AVISO = new Set<ResultadoSolicitar>(["sin_tiempo", "sin_secreto", "correo_invalido", "sin_bandeja", "error_envio"]);

// REQ-11349, REQ-11352
export async function cambiarFechaConProveedor(ref: string, p: DatosGestion & { nueva: { fecha: string; hora: string | null; endDate: string | null } }, d: DepsGestionProveedor): Promise<ResultadoProveedor> {
  const ahora = d.ahora.toISOString();
  const filas = await d.repo.todasDe(ref);
  const out: ResultadoProveedor = { solicitudes: { invalidadas: 0, confirmadas: filas.filter((r) => r.estado === "confirmada").length }, proveedor: "no_hace_falta" };
  // REQ-12267: cada fecha distinta manda un correo al proveedor; pasado el tope lo ve el equipo.
  if (d.permitirCambio && !(await d.permitirCambio(ref))) {
    await avisar(d, { asunto: `${folioReserva(ref)}: demasiados cambios de fecha`, texto: `${p.viaje}: pidieron otro cambio (al ${p.nueva.fecha}) y ya van varios hoy. No se le escribió al proveedor; revísalo tú.` });
    return { ...out, proveedor: "error", motivo: "demasiados cambios de fecha hoy; lo revisa el equipo" };
  }
  // La solicitud abierta ya no vale (pedía la fecha vieja); la confirmada sigue en pie hasta que confirmen la nueva.
  for (const r of filas.filter((x) => alCancelar(x.estado) === "invalidar")) {
    if (await d.repo.cambiar(r.id, r.estado, { estado: "vencida", invalidarEnlace: true, detalle: { ...r.detalle, reemplazadaPorCambio: ahora } }, ahora)) out.solicitudes.invalidadas++;
  }
  await borradoresPendientes(filas, `pidió cambiar la fecha al ${p.nueva.fecha}`, d);
  const hilo = filas.find((r) => proveedorLaConoce(r.estado) && r.messageId)?.messageId ?? null;
  if (d.solicitar && (p.status === "paid" || p.status === "held")) { // REQ-12267: sin pagar no sale reserva al proveedor
    const r = await d.solicitar(ref, { ...p.nueva, inReplyTo: hilo });
    if (PIDIO.has(r)) return { ...out, proveedor: "pedido" };
    if (YA_AVISO.has(r)) return { ...out, proveedor: "error", motivo: r };
    d.log?.(`[gestion-proveedor] ${ref}: la solicitud nueva no salió (${r}); va el correo por su canal`);
  }
  if (!filas.length && p.status !== "paid" && p.status !== "held") return out;
  const nueva = `${p.nueva.fecha}${p.nueva.hora ? ` ${p.nueva.hora}` : ""}`;
  const res = await escribir(ref, filas, { tipo: "cambio_fecha", ref, viaje: p.viaje, fecha: p.fecha, hora: p.hora, nueva: { fecha: p.nueva.fecha, hora: p.nueva.hora } }, d, nueva);
  if (res.proveedor === "avisado") {
    await avisar(d, { asunto: `${folioReserva(ref)}: cambio de fecha pedido al proveedor`, texto: `Mila le pidió al proveedor el cambio de ${p.viaje} del ${p.fecha} al ${nueva} por correo (sin enlace de confirmación). Cuando responda, aplica la fecha en /admin/solicitudes; si no hay lugar, la reserva se queda en la fecha original.` });
  }
  return { ...out, ...res };
}
