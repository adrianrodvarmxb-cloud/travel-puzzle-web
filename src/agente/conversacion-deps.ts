// REQ-12275…REQ-12277: dependencias reales (D1, pasarela, Mila, Resend). Solo lo usan las rutas.
import { getPrisma, getD1 } from "@/lib/prisma";
import { enviarComoMila, baseDeD1 } from "@/notifications/mila-envio"; // INC-039
import { createBookingRepo } from "@/booking/repository";
import { createGatewayClient } from "@/booking/gateway-client";
import { getTourSummary } from "@/booking/tour-summary";
import { proveedoresDeps } from "@/proveedores/deps";
import { sendEmail } from "@/notifications/resend";
import { MILA_CORREO, MILA_REMITENTE } from "@/notifications/lib/remitente-mila";
import { urlAvisosReserva, telefonoMila } from "@/reservas-proveedor/lib/aviso-cliente";
import { correoDelGuia } from "./lib/conversacion";
import type { ConversacionDeps } from "./conversacion";

type Env = Record<string, string | undefined>;

export function conversacionDeps(env: Env): ConversacionDeps {
  const prisma = getPrisma();
  const repo = createBookingRepo(prisma);
  const gateway = createGatewayClient({ url: env.GATEWAY_URL ?? "", secret: env.GATEWAY_SECRET ?? "", fetch });
  return {
    ahora: new Date(),
    reservas: (desde, hasta) => repo.listActiveBetween(desde, hasta),
    porCorreo: (email) => prisma.freetourBooking.findMany({ where: { email, status: "active" }, orderBy: { eventUtcDate: "desc" }, take: 10 }),
    duracion: async (id) => (id ? (await getTourSummary(prisma, id, "es"))?.duration ?? null : null),
    enviados: (refs) => repo.sentKinds(refs),
    marcar: (ref, kind) => repo.markSent(ref, kind),
    mensajes: async (ref) => (await gateway.getMessages(ref)).messages,
    enviar: (ref, texto) => gateway.sendMessage(ref, texto),
    // REQ-12276: Mila decide si puede (ventana de 24 h); si no, el que llama manda correo.
    whatsapp: async (r, texto) => {
      const url = urlAvisosReserva(env.MILA_AVISOS_URL), telefono = telefonoMila(r.phone ?? "");
      if (!url || !telefono) return false;
      const res = await fetch(url, { method: "POST", headers: { authorization: `Bearer ${env.MILA_AVISOS_SECRET ?? ""}`, "content-type": "application/json" },
        body: JSON.stringify({ negocio: "travel-puzzle", folio: r.refNumber, estado: "mensaje_guia", telefono, viaje: "Tour", texto: texto.slice(0, 3000) }), signal: AbortSignal.timeout(15_000) });
      return res.ok && ((await res.json().catch(() => null)) as { enviado?: boolean } | null)?.enviado === true;
    },
    correo: async (r, texto) => {
      const c = correoDelGuia({ ref: r.refNumber, nombre: r.firstName, texto });
      await enviarComoMila({ ...c, to: [r.email] }, { db: baseDeD1(getD1() as never), ahora: new Date().toISOString(), enviar: (m) =>
        sendEmail({ apiKey: env.RESEND_API_KEY ?? "", fetch }, { ...m, to: m.to[0], from: MILA_REMITENTE, replyTo: MILA_CORREO }) });
    },
    avisarPO: (texto) => proveedoresDeps(env).avisarPO("Chat con el guía", texto),
  };
}
