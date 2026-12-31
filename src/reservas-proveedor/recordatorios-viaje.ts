// I/O · REQ-11385: recordatorios antes del viaje (30, 7 y 2 días) de las reservas bajo solicitud confirmadas por el operador
// y pagadas (TripRequest.status = 'paid'). Corre en el cron de retenciones (cada hora). Se marca antes de enviar: un cron
// repetido no manda dos veces el mismo recordatorio. Dependencias por parámetro (DIP).
import type { Cliente, ReservasRepo } from "./repo";
import { correoRecordatorioViaje, recordatorioDebido } from "./lib/recordatorio-viaje";
import { CONFIG_RESERVA_INICIAL, emergenciaDe } from "./lib/config-inicial";
import { PAGO_PROVEEDOR } from "./lib/pago-proveedor"; // REQ-11917
import { altaDe } from "@/proveedores/lib/publicacion";
import { avisoPagoOperador, correoGuia, tareasDebidas, type TareaOperador } from "./lib/antes-del-viaje";
import { folioReserva } from "./lib/solicitud";
import type { Correo } from "@/proveedores/lib/correo";
import type { Solicitud } from "./repo";

type Mail = { to: string; subject: string; html: string; text: string };

export interface DepsRecordatoriosViaje {
  repo: Pick<ReservasRepo, "porEstado" | "cambiar" | "cliente">;
  ahora: Date;
  correo(m: Mail): Promise<unknown>;
  logoUrl: string;
  /** REQ-11178 REQ-11389: WhatsApp del sitio (WHATSAPP_NUMBER) para los contactos y el botón de Mila. */
  whatsapp?: string;
  log?: (m: string) => void;
  /**
   * REQ-11665, REQ-11666: tareas con el operador antes del viaje. El pago solo se le recuerda al PO (nunca se paga); el
   * guía se pide por el hilo de la reserva como borrador con «sí B-…» (sin bandeja, el aviso al PO lleva el texto).
   */
  operador?: {
    /** REQ-11917: PAGO_PROVEEDOR_ON; recordatorios de pago de los proveedores que aún no firman. */
    pagoProveedor?: boolean;
    avisarPO: (asunto: string, texto: string) => Promise<unknown>;
    dejarBorrador?: (c: Correo, p: { proveedorId: string; proveedor: string; tipo: string; enviarEn: string; zonaHoraria?: string; aprobacion?: { contexto: string; idioma: string } }) => Promise<{ id: string }>;
  };
}

// REQ-11665, REQ-11666
async function tareaOperador(s: Solicitud, t: TareaOperador, d: DepsRecordatoriosViaje, op: NonNullable<DepsRecordatoriosViaje["operador"]>) {
  const cfg = CONFIG_RESERVA_INICIAL.find((x) => x.proveedorId === s.proveedorId)!;
  const ref = { folio: folioReserva(s.ref), proveedor: s.detalle.proveedor ?? s.proveedorId, viaje: s.detalle.viaje ?? "" };
  const fecha = s.detalle.fecha ?? "";
  const antes = cfg.antesDelViaje ?? PAGO_PROVEEDOR[s.proveedorId];
  if (t !== "guia") {
    const a = avisoPagoOperador(ref, { fecha, pagoDias: t === "pago" ? antes.pagoDias! : null, pago: cfg.terminos?.pago ?? "según la factura del proveedor",
      confirmacion: s.confirmacionProveedor, fuente: antes.fuente, sinFirma: !altaDe(s.proveedorId)?.reservarYCobrar.convenioFirmado });
    await op.avisarPO(a.asunto, a.texto);
    return;
  }
  const c = correoGuia({ proveedorId: s.proveedorId, saludo: s.detalle.saludo ?? null, trato: s.detalle.trato === "tu" ? "tu" : "usted", para: s.detalle.para ?? [], cc: s.detalle.cc ?? [],
    folio: ref.folio, viaje: ref.viaje, fecha, idioma: s.detalle.idioma === "en" ? "en" : "es", messageId: s.messageId });
  if (c && op.dejarBorrador) {
    await op.dejarBorrador(c, { proveedorId: s.proveedorId, proveedor: ref.proveedor, tipo: "reserva", enviarEn: d.ahora.toISOString(), zonaHoraria: s.detalle.zonaHoraria || undefined,
      aprobacion: { contexto: `Pedir el guía en destino de ${ref.folio} (llegada ${fecha}).`, idioma: s.detalle.idioma === "en" ? "en" : "es" } });
    await op.avisarPO(`${ref.folio}: pedir el guía a ${ref.proveedor}`, `Dejé el correo en la bandeja para tu «sí B-…». Cuando conteste, pásale el nombre y teléfono del guía a Mila para el viajero.\nFuente: ${antes.fuente}`);
  } else {
    await op.avisarPO(`${ref.folio}: pedir el guía a ${ref.proveedor}`, c ? `No hay bandeja de borradores: pídeselo tú por el hilo de la reserva.\n\n${c.text}` : `Pídele a ${ref.proveedor} el nombre y teléfono del guía en destino (llegada ${fecha}).`);
  }
}

// REQ-11385
export async function recordarViajes(d: DepsRecordatoriosViaje): Promise<{ enviados: number; errores: number }> {
  const r = { enviados: 0, errores: 0 };
  const ahora = d.ahora.toISOString();
  for (const s of await d.repo.porEstado(["confirmada"], 500)) {
    try {
      const enviados = s.detalle.recordatoriosViaje ?? [];
      const toca = recordatorioDebido(s.detalle.fecha ?? "", d.ahora, enviados);
      const hechas = s.detalle.tareasOperador ?? [];
      const antes = d.operador ? CONFIG_RESERVA_INICIAL.find((x) => x.proveedorId === s.proveedorId)?.antesDelViaje
        ?? (d.operador.pagoProveedor ? PAGO_PROVEEDOR[s.proveedorId] : null) : null; // REQ-11917
      const tareas = tareasDebidas(s.detalle.fecha ?? "", d.ahora, antes, hechas); // REQ-11665 REQ-11666
      if (!toca && !tareas.length) continue;
      const c: Cliente | null = await d.repo.cliente(s.ref);
      if (!c || c.estadoSolicitud !== "paid") continue; // solo reservas ya pagadas
      if (tareas.length) {
        // Se marca antes de avisar: un cron repetido no repite la tarea.
        if (!(await d.repo.cambiar(s.id, "confirmada", { detalle: { ...s.detalle, tareasOperador: [...hechas, ...tareas] } }, ahora))) continue;
        s.detalle = { ...s.detalle, tareasOperador: [...hechas, ...tareas] };
        for (const t of tareas) await tareaOperador(s, t, d, d.operador!).catch((e) => d.log?.(`[reserva-proveedor] tarea ${t} ${s.ref}: ${(e as Error).message}`));
      }
      if (!toca) continue;
      if (!(await d.repo.cambiar(s.id, "confirmada", { detalle: { ...s.detalle, recordatoriosViaje: [...enviados, ...toca.marcar] } }, ahora))) continue;
      const m = correoRecordatorioViaje({
        idioma: c.idioma, email: c.email, nombre: c.nombre, folio: s.ref, viaje: s.detalle.viaje ?? "", fecha: s.detalle.fecha ?? "", hora: s.detalle.hora,
        punto: s.detalle.puntoEncuentro, confirmacion: s.confirmacionProveedor, dias: toca.dias, // REQ-11869
        datos: CONFIG_RESERVA_INICIAL.find((x) => x.proveedorId === s.proveedorId)?.datosObligatorios ?? [], visa: c.visa, emergencia: s.detalle.emergencia ?? emergenciaDe(s.proveedorId), // REQ-11872
        operador: s.detalle.proveedor ?? null, // REQ-11133
        whatsapp: d.whatsapp ?? null, // REQ-11178 REQ-11389
      }, d.logoUrl);
      if (m) { await d.correo(m); r.enviados++; }
    } catch (e) {
      r.errores++;
      d.log?.(`[reserva-proveedor] recordatorio de viaje ${s.ref}: ${(e as Error).message}`);
    }
  }
  return r;
}
