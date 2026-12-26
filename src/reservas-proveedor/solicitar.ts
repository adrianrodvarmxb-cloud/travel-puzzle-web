// I/O · REQ-11263 (plan REQ-11153, PR 3; gates A y B firmados): tras la retención de la tarjeta («held»), pide la reserva
// al proveedor del viaje. Solo si tiene config válida, canal correo y reservaModo != 'apagado' (hoy los 8 están apagados).
// Gate B: las 3 primeras de cada proveedor quedan en la bandeja de borradores para el «sí B-…» del PO (REQ-11156);
// después salen directo por Resend desde comercial@ con copia al PO. Canal 'portal': nada aquí (el aviso al PO con los
// datos es REQ-11252, PR #1115; no se duplica). Aquí no se cobra ni se libera nada.
// REQ-11319: cuando la solicitud sale directo al proveedor, se le avisa al viajero ('recibida', por Mila o correo).
import type { Correo } from "@/proveedores/lib/correo";
import { leerConfigReserva, destinatariosReserva } from "./lib/config";
import type { Capacidad } from "@/proveedores/lib/publicacion";
import { decidirSalida, estadoInicial } from "./lib/aprobacion";
import { calcularCorte, limiteExterior } from "./lib/plazo";
import { corteParaCliente } from "./lib/plazo-cliente";
import { armarSolicitud, folioReserva, type Pide } from "./lib/solicitud";
import { CONFIG_RESERVA_INICIAL } from "./lib/config-inicial";
import { pideCancelacionPorReserva } from "@/proveedores/lib/cancelacion-respaldo";
import { granLujoConTabla } from "@/proveedores/lib/gran-lujo"; // REQ-12423
import { crearEnlaces } from "./lib/token";
import { captureBefore, datosDeViaje, inicioTour, pedidoDeViaje } from "./lib/viaje";
import { avisoComentarios, avisoNoSalio, avisoPendiente } from "./lib/avisos";
import type { ReservasRepo, Detalle } from "./repo";
import { avisarCliente, type DepsAvisoCliente } from "./resolucion";
import { horasHasta } from "./lib/aviso-cliente";

export interface DepsSolicitar {
  repo: Pick<ReservasRepo, "viajeYProveedor" | "abiertaDe" | "crear" | "cambiar">;
  ahora: Date;
  /** Secreto existente del Worker para firmar los enlaces (MILA_AVISOS_SECRET; sin variable nueva: tope de 128). */
  secreto: string;
  /** URL pública del sitio (los enlaces van a /api/reservas-proveedor/<token>). */
  siteUrl: string;
  nuevoId: () => string;
  nonce: () => string;
  /** Cuándo quedó retenida la tarjeta (para el corte antes de que Stripe la suelte). */
  heldAt?: Date;
  /** Envío real por Resend (modo directo). */
  enviar: (c: Correo) => Promise<string>;
  /**
   * REQ-11156: deja el correo en la bandeja para el «sí B-…» del PO. undefined si la bandeja está apagada o en modo «auto»
   * (en «auto» saldría sola y el gate B exige el «sí»): entonces no sale y se avisa al PO.
   */
  dejarBorrador?: (c: Correo, p: { proveedorId: string; proveedor: string; tipo: string; enviarEn: string; zonaHoraria?: string; aprobacion?: { contexto: string; idioma: string } }) => Promise<{ id: string }>;
  avisarPO: (asunto: string, texto: string) => Promise<unknown>;
  log?: (m: string) => void;
  /** REQ-11319: aviso al viajero (Mila o correo de respaldo). Sin ella no se le avisa. */
  cliente?: DepsAvisoCliente;
  /** REQ-11438: candado de publicación (por omisión, el registro real de altas). */
  candado?: (proveedorId: string, capacidad: Capacidad) => boolean;
  /** REQ-11701: de dónde viene la solicitud, para el contexto del borrador (por omisión, la retención de tarjeta). */
  origen?: string;
}

export type ResultadoSolicitar =
  | "sin_solicitud" | "sin_proveedor" | "apagado" | "portal" | "api" | "sin_config" | "duplicada" | "sin_tiempo" | "sin_secreto"
  | "correo_invalido" | "sin_bandeja" | "borrador" | "enviada" | "error_envio";

/**
 * REQ-11349: cambio de fecha pedido por el viajero (Mila). La solicitud nueva pide la fecha nueva en el mismo hilo de la
 * anterior; el TripRequest conserva su fecha hasta que el proveedor confirme (responder.ts la aplica entonces).
 */
export interface CambioFecha { fecha: string; hora: string | null; endDate: string | null; inReplyTo?: string | null }

// REQ-11263
export async function solicitarReserva(ref: string, d: DepsSolicitar, cambio?: CambioFecha): Promise<ResultadoSolicitar> {
  const leido = await d.repo.viajeYProveedor(ref);
  // REQ-11349: con cambio, se pide la fecha nueva; la original queda anotada en el detalle.
  const datos = leido && cambio ? { ...leido, viaje: { ...leido.viaje, date: cambio.fecha, time: cambio.hora ?? leido.viaje.time, endDate: cambio.endDate ?? leido.viaje.endDate } } : leido;
  if (!datos) return "sin_solicitud";
  if (!datos.proveedor) {
    // REQ-11379: el viaje es de una agencia que no está ligada a ningún proveedor (Proveedor.agencyId): no sale y el PO lo sabe.
    // Un viaje propio de Travel Puzzle (sin agencia) no se le pide a nadie: el aviso de la retención (REQ-11252) basta.
    if (datos.agencia) {
      const a = avisoNoSalio({ folio: folioReserva(datos.viaje.ref), proveedor: datos.agencia.nombre, viaje: datos.viaje.tripTitle },
        `la agencia «${datos.agencia.nombre}» (${datos.agencia.id}) no está ligada a ningún proveedor (Proveedor.agencyId); liga el proveedor antes de encenderlo`);
      await d.avisarPO(a.asunto, a.texto).catch((e) => d.log?.(`[reserva-proveedor] aviso al PO ${datos.viaje.ref}: ${(e as Error).message}`));
    }
    return "sin_proveedor";
  }
  const config = leerConfigReserva(datos.proveedor, d.candado); // REQ-11438
  const salida = decidirSalida(config);
  if (!config || salida === "no_solicitar") return "apagado";
  if (config.canalReserva === "portal") return "portal"; // REQ-11252 ya le avisa al PO con los datos
  if (config.canalReserva === "api") return "api";
  const nombre = String(datos.proveedor.nombre ?? config.proveedorId);
  const v = datos.viaje;
  const folio = folioReserva(v.ref);
  const pide: Pide = { ...(pideCancelacionPorReserva(v.tripId) && { cancelacion: true }), // REQ-11871
    ...(granLujoConTabla(v.tripId) && { sinCompras: true }), // REQ-12423 (convenio v6, cl. 4.6)
    ...(CONFIG_RESERVA_INICIAL.find((x) => x.proveedorId === config.proveedorId)?.emergenciaAlConfirmar && { emergencia: true }) }; // REQ-11872
  const info = { ...datosDeViaje(v), pide };
  const r = { folio, proveedor: nombre, viaje: info.viaje };
  const avisar = (a: { asunto: string; texto: string }) => d.avisarPO(a.asunto, a.texto).catch((e) => d.log?.(`[reserva-proveedor] aviso al PO ${folio}: ${(e as Error).message}`));
  const { para } = destinatariosReserva(config, info.personas);
  if (!para.length) return "sin_config";
  if (await d.repo.abiertaDe(v.ref, config.proveedorId)) return "duplicada";

  const ahora = d.ahora.toISOString();
  const corte = calcularCorte({ ahora: d.ahora, plazoHoras: config.plazoHoras, captureBefore: d.heldAt ? captureBefore(d.heldAt) : null, inicioTour: inicioTour(v) });
  if (corte.sinTiempo) { await avisar(avisoNoSalio(r, "ya no hay tiempo para que responda antes del corte (24 h antes del tour o de que venza la retención)")); return "sin_tiempo"; }
  if (!d.secreto) { await avisar(avisoNoSalio(r, "falta el secreto para firmar los enlaces")); return "sin_secreto"; }

  const estado = estadoInicial(salida)!;
  // REQ-11376: con el gate B el corte se recalcula cuando el borrador sale (barrido.ts); los enlaces valen hasta el límite
  // exterior (retención o tour − 24 h) y el barrido los invalida al vencer el corte real.
  const vence = estado === "pendiente_aprobacion" ? limiteExterior(d.ahora, d.heldAt, v) : corte.corteAt;
  const enlaces = await crearEnlaces(d.secreto, { base: `${d.siteUrl.replace(/\/+$/, "")}/api/reservas-proveedor`, folio, vence: Date.parse(vence), nonce: d.nonce() });
  const desde = leido && cambio ? `${leido.viaje.date}${leido.viaje.time ? ` ${leido.viaje.time}` : ""}` : undefined;
  const sol = armarSolicitud({ config, datos: info, corteAt: corte.corteAt, enlaces, ...(cambio && { cambioDesde: desde, inReplyTo: cambio.inReplyTo ?? undefined }) });
  if (!sol) { await avisar(avisoNoSalio(r, "el correo no se pudo armar (destinatario bloqueado o texto con montos)")); return "correo_invalido"; }

  if (estado === "pendiente_aprobacion" && !d.dejarBorrador) {
    await avisar(avisoNoSalio(r, "toca tu «sí» (gate B) y la bandeja de borradores no está en modo whatsapp o manual"));
    return "sin_bandeja";
  }
  const { cc } = destinatariosReserva(config, info.personas);
  const detalle: Detalle = { ...pedidoDeViaje(v), viaje: info.viaje, proveedor: nombre, idioma: config.idioma, zonaHoraria: config.zonaHoraria,
    para, cc, contacto: String(datos.proveedor.contacto ?? ""), saludo: config.saludo, trato: config.trato, // REQ-11290
      plazoHoras: config.plazoHoras, // REQ-11376
      pide, // REQ-11871 REQ-11872
    ...(cambio && leido && { cambioDeFecha: { desde: leido.viaje.date, desdeHora: leido.viaje.time || null, endDate: cambio.endDate, pedidoAt: ahora } }) }; // REQ-11349
  const id = d.nuevoId();
  await d.repo.crear({ id, ref: v.ref, proveedorId: config.proveedorId, estado, messageId: null, tokenHash: enlaces.tokenHash,
    enviadaAt: null, corteAt: corte.corteAt, recordatorios: 0, confirmacionProveedor: null, confirmadoPor: null, detalle, createdAt: ahora });

  if (estado === "pendiente_aprobacion") {
    const b = await d.dejarBorrador!(sol.correo, { proveedorId: config.proveedorId, proveedor: nombre, tipo: "reserva", enviarEn: ahora, zonaHoraria: config.zonaHoraria,
      aprobacion: { contexto: `Solicitud de reserva ${folio} (${d.origen ?? "retención de tarjeta"}). Gate B: una de las 3 primeras de ${nombre}.`, idioma: config.idioma } });
    await d.repo.cambiar(id, "pendiente_aprobacion", { detalle: { ...detalle, borradorId: b.id } }, ahora);
    await avisar(avisoPendiente(r, sol.faltantes));
    if (sol.comentariosOmitidos) await avisar(avisoComentarios(r)); // REQ-11370
    return "borrador";
  }
  try {
    const messageId = await d.enviar(sol.correo);
    await d.repo.cambiar(id, "enviada", { messageId, enviadaAt: ahora }, ahora);
    if (d.cliente && !cambio) await avisarCliente({ id, ref: v.ref, proveedorId: config.proveedorId, estado: "enviada", messageId, tokenHash: null, enviadaAt: ahora, corteAt: corte.corteAt,
      recordatorios: 0, confirmacionProveedor: null, confirmadoPor: null, detalle, createdAt: ahora, updatedAt: ahora }, "recibida", { plazoHoras: horasHasta(corteParaCliente({ proveedorId: config.proveedorId, corteAt: corte.corteAt, createdAt: ahora, detalle }), d.ahora) /* REQ-12424 */ },
      { ...d.cliente, soloMila: true }); // REQ-11319; REQ-11383: el correo «Tu tarjeta está retenida» ya lleva el plazo (un solo correo del mismo evento)
    if (sol.comentariosOmitidos) await avisar(avisoComentarios(r)); // REQ-11370
    return "enviada";
  } catch (e) {
    d.log?.(`[reserva-proveedor] envío ${folio}: ${(e as Error).message}`);
    await d.repo.cambiar(id, "enviada", { estado: "revision", invalidarEnlace: true }, ahora);
    await avisar(avisoNoSalio(r, `falló el envío por Resend (${(e as Error).message.slice(0, 120)})`));
    return "error_envio";
  }
}
