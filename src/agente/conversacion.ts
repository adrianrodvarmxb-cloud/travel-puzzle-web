// REQ-12275, REQ-12277: orquesta el contacto viajero-guía; las reglas viven en lib/conversacion y todo entra por parámetro.
import { conversacionPermitida, enVentana, marcaMensaje, mensajesNuevos, paraViajero, pidePago, respuestaSinCita } from "./lib/conversacion";
import type { BookingMessage } from "@/booking/gateway-client";

const H = 3_600_000;
export interface ReservaConversacion { refNumber: string; email: string; firstName: string; phone: string | null; eventUtcDate: string | null; tourExternalId: number | null }
export interface ConversacionDeps {
  ahora: Date;
  reservas(desdeUtc: string, hastaUtc: string): Promise<ReservaConversacion[]>;
  porCorreo(email: string): Promise<ReservaConversacion[]>;
  duracion(tourExternalId: number | null): Promise<string | null>;
  enviados(refs: string[]): Promise<Set<string>>;
  marcar(ref: string, kind: string): Promise<void>;
  mensajes(ref: string): Promise<BookingMessage[]>;
  enviar(ref: string, texto: string): Promise<unknown>;
  /** true solo si WhatsApp lo entregó (ventana de 24 h o plantilla). */
  whatsapp(r: ReservaConversacion, texto: string): Promise<boolean>;
  correo(r: ReservaConversacion, texto: string): Promise<unknown>;
  avisarPO(texto: string): Promise<unknown>;
}

const utc = (ms: number) => new Date(ms).toISOString().slice(0, 19).replace("T", " ");

async function enCurso(rs: ReservaConversacion[], d: ConversacionDeps) {
  const si = await Promise.all(rs.map(async (r) => conversacionPermitida(r.refNumber) && enVentana(r, await d.duracion(r.tourExternalId).catch(() => null), d.ahora)));
  return rs.filter((_, i) => si[i]);
}

// REQ-12275
export async function relevarGuia(d: ConversacionDeps) {
  const t = d.ahora.getTime();
  // shortcut: 12 h atrás cubre tours de hasta 6 h; subirlo si alguno dura más.
  const rs = await enCurso(await d.reservas(utc(t - 12 * H), utc(t + 24 * H)), d);
  const enviados = await d.enviados(rs.map((r) => r.refNumber));
  const s = { revisadas: rs.length, entregados: 0, fallidos: 0 };
  for (const r of rs) {
    try {
      for (const m of mensajesNuevos(await d.mensajes(r.refNumber), enviados, r.refNumber)) {
        if (pidePago(m.message)) await d.avisarPO(`Guía de la reserva ${r.refNumber} pidió un pago o datos de cuenta; NO se le reenvió al viajero:\n\n${m.message}`);
        else {
          const texto = paraViajero(m.message);
          if (texto && !(await d.whatsapp(r, texto).catch(() => false))) await d.correo(r, texto);
        }
        await d.marcar(r.refNumber, marcaMensaje(m.id));
        s.entregados++;
      }
    } catch (e) {
      console.error(`[conversaciones] ${r.refNumber}:`, (e as Error).message);
      s.fallidos++;
    }
  }
  return s;
}

// REQ-12277
export async function viajeroPorCorreo(c: { de: string; asunto: string; texto: string }, d: ConversacionDeps): Promise<{ estado: "enviado"; ref: string } | { estado: "no_es" }> {
  const rs = await enCurso(await d.porCorreo(c.de.trim().toLowerCase()), d);
  const citada = rs.filter((r) => `${c.asunto}\n${c.texto}`.includes(r.refNumber));
  const r = rs.length === 1 ? rs[0] : citada.length === 1 ? citada[0] : null;
  const texto = r ? respuestaSinCita(c.texto) : "";
  if (!r || !texto) return { estado: "no_es" };
  await d.enviar(r.refNumber, texto);
  return { estado: "enviado", ref: r.refNumber };
}
