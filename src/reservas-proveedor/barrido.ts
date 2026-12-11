// I/O · REQ-11265 y REQ-11267 (plan REQ-11153, PR 3; gates A y B firmados). Corre en el cron de retenciones, cada hora:
// - REQ-11267: una solicitud que esperaba el «sí B-…» del PO pasa a 'enviada' cuando su borrador salió (y suma una
//   aprobación previa al proveedor, gate B); si el PO lo canceló, queda 'vencida' y se le avisa.
// - REQ-11265: recordatorio a la mitad del plazo y 2 h antes del corte (el último además avisa al PO para escalar por
//   WhatsApp o teléfono); al corte, 'vencida', el enlace deja de servir y se avisa al PO. Sin liberar dinero (PR 4).
import type { Correo } from "@/proveedores/lib/correo";
import type { Borrador } from "@/proveedores/lib/borradores";
import { siguientePaso } from "./lib/plazo";
import { folioReserva } from "./lib/solicitud";
import { armarRecordatorio, avisoEscalar, avisoNoSalio, avisoVencida } from "./lib/avisos";
import type { ReservasRepo, Solicitud } from "./repo";

export interface DepsBarrido {
  repo: Pick<ReservasRepo, "porEstado" | "cambiar" | "sumarAprobada">;
  ahora: Date;
  enviar: (c: Correo) => Promise<string>;
  /** REQ-11267: lee el borrador de la bandeja (REQ-10693). Sin bandeja, undefined. */
  borrador?: (id: string) => Promise<Pick<Borrador, "estado" | "mensajeId" | "enviadoEn"> | null>;
  avisarPO: (asunto: string, texto: string) => Promise<unknown>;
  log?: (m: string) => void;
}

export interface ResultadoBarrido { aprobadas: number; recordatorios: number; escaladas: number; vencidas: number; errores: number }

const ref = (s: Solicitud) => ({ folio: folioReserva(s.ref), proveedor: s.detalle.proveedor ?? s.proveedorId, viaje: s.detalle.viaje ?? "" });

// REQ-11265, REQ-11267
export async function barrerSolicitudes(d: DepsBarrido): Promise<ResultadoBarrido> {
  const r: ResultadoBarrido = { aprobadas: 0, recordatorios: 0, escaladas: 0, vencidas: 0, errores: 0 };
  const ahora = d.ahora.toISOString();
  const t = d.ahora.getTime();
  const avisar = (a: { asunto: string; texto: string }) => d.avisarPO(a.asunto, a.texto).catch((e) => d.log?.(`[reserva-proveedor] aviso al PO: ${(e as Error).message}`));
  const vencer = async (s: Solicitud, a = avisoVencida(ref(s))) => {
    if (await d.repo.cambiar(s.id, s.estado, { estado: "vencida", invalidarEnlace: true }, ahora)) { r.vencidas++; await avisar(a); }
  };

  for (const s of await d.repo.porEstado(["pendiente_aprobacion", "enviada", "recordada", "revision"])) {
    try {
      const corte = s.corteAt ? Date.parse(s.corteAt) : NaN;
      if (s.estado === "pendiente_aprobacion") {
        // REQ-11267
        const b = s.detalle.borradorId && d.borrador ? await d.borrador(s.detalle.borradorId) : null;
        if (b?.estado === "enviado") {
          if (await d.repo.cambiar(s.id, "pendiente_aprobacion", { estado: "enviada", messageId: b.mensajeId, enviadaAt: b.enviadoEn ?? ahora }, ahora)) {
            await d.repo.sumarAprobada(s.proveedorId, ahora);
            r.aprobadas++;
          }
        } else if (b && (b.estado === "cancelado" || b.estado === "vencido" || b.estado === "error")) {
          await vencer(s, avisoNoSalio(ref(s), `el borrador quedó «${b.estado}» y no se le pidió la reserva`));
        } else if (Number.isFinite(corte) && t >= corte) {
          await vencer(s, avisoNoSalio(ref(s), "llegó el corte sin tu «sí» y no se le pidió la reserva"));
        }
        continue;
      }
      if (s.estado === "revision") {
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
