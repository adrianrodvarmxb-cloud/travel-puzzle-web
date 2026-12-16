// I/O · REQ-11385: recordatorios antes del viaje (30, 7 y 2 días) de las reservas bajo solicitud confirmadas por el operador
// y pagadas (TripRequest.status = 'paid'). Corre en el cron de retenciones (cada hora). Se marca antes de enviar: un cron
// repetido no manda dos veces el mismo recordatorio. Dependencias por parámetro (DIP).
import type { Cliente, ReservasRepo } from "./repo";
import { correoRecordatorioViaje, recordatorioDebido } from "./lib/recordatorio-viaje";
import { CONFIG_RESERVA_INICIAL, emergenciaDe } from "./lib/config-inicial";

type Mail = { to: string; subject: string; html: string; text: string };

export interface DepsRecordatoriosViaje {
  repo: Pick<ReservasRepo, "porEstado" | "cambiar" | "cliente">;
  ahora: Date;
  correo(m: Mail): Promise<unknown>;
  logoUrl: string;
  /** REQ-11178 REQ-11389: WhatsApp del sitio (WHATSAPP_NUMBER) para los contactos y el botón de Mila. */
  whatsapp?: string;
  log?: (m: string) => void;
}

// REQ-11385
export async function recordarViajes(d: DepsRecordatoriosViaje): Promise<{ enviados: number; errores: number }> {
  const r = { enviados: 0, errores: 0 };
  const ahora = d.ahora.toISOString();
  for (const s of await d.repo.porEstado(["confirmada"], 500)) {
    try {
      const enviados = s.detalle.recordatoriosViaje ?? [];
      const toca = recordatorioDebido(s.detalle.fecha ?? "", d.ahora, enviados);
      if (!toca) continue;
      const c: Cliente | null = await d.repo.cliente(s.ref);
      if (!c || c.estadoSolicitud !== "paid") continue; // solo reservas ya pagadas
      if (!(await d.repo.cambiar(s.id, "confirmada", { detalle: { ...s.detalle, recordatoriosViaje: [...enviados, ...toca.marcar] } }, ahora))) continue;
      const m = correoRecordatorioViaje({
        idioma: c.idioma, email: c.email, nombre: c.nombre, folio: s.ref, viaje: s.detalle.viaje ?? "", fecha: s.detalle.fecha ?? "", hora: s.detalle.hora,
        punto: s.detalle.puntoEncuentro, confirmacion: s.confirmacionProveedor, dias: toca.enviar,
        datos: CONFIG_RESERVA_INICIAL.find((x) => x.proveedorId === s.proveedorId)?.datosObligatorios ?? [], visa: c.visa, emergencia: emergenciaDe(s.proveedorId),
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
