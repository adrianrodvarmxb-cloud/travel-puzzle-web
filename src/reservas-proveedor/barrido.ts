// I/O · REQ-11265 y REQ-11267 (plan REQ-11153, PR 3; gates A y B firmados). Corre en el cron de retenciones, cada hora:
// - REQ-11267: una solicitud que esperaba el «sí B-…» del PO pasa a 'enviada' cuando su borrador salió (y suma una
//   aprobación previa al proveedor, gate B); si el PO lo canceló, queda 'vencida' y se le avisa.
// - REQ-11265: recordatorio a la mitad del plazo y 2 h antes del corte (el último además avisa al PO para escalar por
//   WhatsApp o teléfono); al corte, 'vencida', el enlace deja de servir y se avisa al PO.
// - REQ-11318 (gate D, opción recomendada): con `resolucion`, al vencer una solicitud que sí salió al proveedor se libera lo
//   retenido al instante si el proveedor tiene cobroAuto=1 (con 0, solo el aviso al PO). Una que nunca salió (esperaba el
//   «sí B-…») no libera ni avisa al viajero: el PO la canceló o no la aprobó y decide él.
// - REQ-11319: el viajero se entera por Mila (o correo de respaldo) cuando su solicitud sale ('recibida') o vence.
import type { Correo } from "@/proveedores/lib/correo";
import type { Borrador } from "@/proveedores/lib/borradores";
import { siguientePaso } from "./lib/plazo";
import { folioReserva } from "./lib/solicitud";
import { armarRecordatorio, avisoEscalar, avisoNoSalio, avisoVencida } from "./lib/avisos";
import type { ReservasRepo, Solicitud } from "./repo";
import { avisarCliente, resolverDinero, type DepsResolucion } from "./resolucion";
import { horasHasta } from "./lib/aviso-cliente";
import { calcularCorte } from "./lib/plazo";
import { corteParaCliente } from "./lib/plazo-cliente";
import { captureBefore, inicioTour } from "./lib/viaje";

/**
 * REQ-11376: el corte de una solicitud que salió con el «sí B-…»: desde el envío real, con el plazo del convenio con que se
 * pidió, y nunca después de la retención − 24 h ni del tour − 24 h (la solicitud nace al retener: createdAt).
 */
export function corteAlSalir(s: Pick<Solicitud, "createdAt" | "detalle">, enviadaAt: string): string {
  return calcularCorte({ ahora: enviadaAt, plazoHoras: s.detalle.plazoHoras ?? null, captureBefore: captureBefore(s.createdAt),
    inicioTour: inicioTour({ date: s.detalle.fecha ?? "", time: s.detalle.hora ?? "" }) }).corteAt;
}

export interface DepsBarrido {
  repo: Pick<ReservasRepo, "porEstado" | "cambiar" | "sumarAprobada">;
  ahora: Date;
  enviar: (c: Correo) => Promise<string>;
  /** REQ-11267: lee el borrador de la bandeja (REQ-10693). Sin bandeja, undefined. */
  borrador?: (id: string) => Promise<Pick<Borrador, "estado" | "mensajeId" | "enviadoEn"> | null>;
  avisarPO: (asunto: string, texto: string) => Promise<unknown>;
  log?: (m: string) => void;
  /** REQ-11318, REQ-11319: liberar al vencer (detrás de cobroAuto) y avisar al viajero. Sin ella, nada se mueve. */
  resolucion?: DepsResolucion;
}

export interface ResultadoBarrido { aprobadas: number; recordatorios: number; escaladas: number; vencidas: number; errores: number }

const ref = (s: Solicitud) => ({ folio: folioReserva(s.ref), proveedor: s.detalle.proveedor ?? s.proveedorId, viaje: s.detalle.viaje ?? "" });

// REQ-11265, REQ-11267
export async function barrerSolicitudes(d: DepsBarrido): Promise<ResultadoBarrido> {
  const r: ResultadoBarrido = { aprobadas: 0, recordatorios: 0, escaladas: 0, vencidas: 0, errores: 0 };
  const ahora = d.ahora.toISOString();
  const t = d.ahora.getTime();
  const avisar = (a: { asunto: string; texto: string }) => d.avisarPO(a.asunto, a.texto).catch((e) => d.log?.(`[reserva-proveedor] aviso al PO: ${(e as Error).message}`));
  const vencer = async (s: Solicitud, a?: { asunto: string; texto: string }) => {
    if (!(await d.repo.cambiar(s.id, s.estado, { estado: "vencida", invalidarEnlace: true }, ahora))) return;
    r.vencidas++;
    // REQ-11349: venció un CAMBIO de fecha: la reserva sigue en la fecha original; no se libera ni se le dice «vencida» al viajero.
    if (!a && s.detalle.cambioDeFecha) a = { asunto: `${ref(s).folio}: venció el cambio de fecha`, texto: `${ref(s).proveedor} no confirmó el cambio de ${ref(s).viaje} al ${s.detalle.fecha}. La reserva se queda en la fecha original (${s.detalle.cambioDeFecha.desde}); no se liberó nada. Avísale al viajero.` };
    if (a || !d.resolucion) {
      await avisar(a ?? avisoVencida(ref(s)));
      // REQ-11381: si venció sin el «sí B-…» del PO, el viajero también se entera (la tarjeta sigue retenida hasta que se libere).
      if (d.resolucion && s.estado === "pendiente_aprobacion" && !s.detalle.cambioDeFecha) await avisarCliente({ ...s, estado: "vencida" }, "vencida", { cobrado: false, liberada: false }, d.resolucion.cliente);
      return;
    }
    // REQ-11318: salió al proveedor y venció sin confirmación válida → liberar (cobroAuto=1) y un solo aviso al PO.
    const dinero = await resolverDinero(s, { estado: "vencida", origen: "barrido" }, d.resolucion);
    await avisar(avisoVencida(ref(s), dinero));
    await avisarCliente({ ...s, estado: "vencida" }, "vencida", { cobrado: false, liberada: dinero.tipo === "liberado" }, d.resolucion.cliente); // REQ-11319
  };

  for (const s of await d.repo.porEstado(["pendiente_aprobacion", "enviada", "recordada", "revision"])) {
    try {
      const corte = s.corteAt ? Date.parse(s.corteAt) : NaN;
      if (s.estado === "pendiente_aprobacion") {
        // REQ-11267
        const b = s.detalle.borradorId && d.borrador ? await d.borrador(s.detalle.borradorId) : null;
        if (b?.estado === "enviado") {
          // REQ-11376: el plazo del proveedor corre desde que la solicitud SALE (no desde la retención): se recalcula el corte.
          const enviadaAt = b.enviadoEn ?? ahora;
          const corteAt = corteAlSalir(s, enviadaAt);
          if (await d.repo.cambiar(s.id, "pendiente_aprobacion", { estado: "enviada", messageId: b.mensajeId, enviadaAt, corteAt }, ahora)) {
            await d.repo.sumarAprobada(s.proveedorId, ahora);
            r.aprobadas++;
            // REQ-11319: la solicitud salió al proveedor: el viajero sabe que se pidió y cuánto puede tardar.
            if (d.resolucion) await avisarCliente({ ...s, estado: "enviada", corteAt }, "recibida", { plazoHoras: horasHasta(corteParaCliente({ ...s, corteAt }), d.ahora) /* REQ-12424 */ }, d.resolucion.cliente);
          }
        } else if (b && (b.estado === "cancelado" || b.estado === "vencido" || b.estado === "error")) {
          await vencer(s, avisoNoSalio(ref(s), `el borrador quedó «${b.estado}» y no se le pidió la reserva`));
        } else if (Number.isFinite(corte) && t >= corte) {
          await vencer(s, avisoNoSalio(ref(s), "llegó el corte sin tu «sí» y no se le pidió la reserva"));
        }
        continue;
      }
      if (s.estado === "revision") {
        // REQ-11871: el operador sí confirmó y solo falta decirle el importe al viajero: no vence como «sin respuesta».
        if (s.detalle.motivos?.includes("cancelacion")) continue;
        if (Number.isFinite(corte) && t >= corte) await vencer(s);
        continue;
      }
      if (!s.enviadaAt || !s.corteAt) continue;
      const paso = siguientePaso({ enviadaAt: s.enviadaAt, corteAt: s.corteAt, recordatoriosEnviados: s.recordatorios, ahora: d.ahora });
      if (paso.tipo === "vencida") { await vencer(s); continue; }
      if (paso.tipo !== "recordar") continue;
      // REQ-11290: el recordatorio con el saludo, el trato y la firma del método de ese proveedor.
      const c = armarRecordatorio({ proveedorId: s.proveedorId, saludo: s.detalle.saludo ?? null, trato: s.detalle.trato === "tu" ? "tu" : "usted", para: s.detalle.para ?? [], cc: s.detalle.cc ?? [], folio: ref(s).folio, viaje: s.detalle.viaje ?? "", idioma: s.detalle.idioma === "en" ? "en" : "es",
        zonaHoraria: s.detalle.zonaHoraria || "America/Mexico_City", corteAt: s.corteAt, numero: paso.numero, escalar: paso.escalar, messageId: s.messageId });
      // Se marca antes de enviar: un cron repetido no manda dos veces el mismo recordatorio (idempotencyKey lo cubre en Resend).
      if (!(await d.repo.cambiar(s.id, s.estado, { estado: "recordada", recordatorios: paso.numero }, ahora))) continue;
      if (c) { await d.enviar(c); r.recordatorios++; }
      if (paso.escalar) { r.escaladas++; await avisar(avisoEscalar(ref(s), { corteAt: s.corteAt, contacto: s.detalle.contacto ?? "" })); }
    } catch (e) {
      r.errores++;
      d.log?.(`[reserva-proveedor] barrido ${s.ref}: ${(e as Error).message}`);
    }
  }
  return r;
}
