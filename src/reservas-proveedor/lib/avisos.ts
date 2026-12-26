// Puro · REQ-11264, REQ-11265, REQ-11266 (plan REQ-11153, PR 3): textos de los avisos al PO y el recordatorio al proveedor.
// Sin montos, netos ni cuentas (el recordatorio pasa por el mismo filtro que la solicitud). Sin Date.now(): las horas llegan.
import { armarCorreo, type Correo } from "@/proveedores/lib/correo";
import { firmaSeguimiento } from "@/proveedores/lib/metodo-seguimiento";
import { bloqueosSolicitud, horaProveedor, saludoDe, traeDatosDeDinero } from "./solicitud";
import type { Trato } from "./config";
import { motivosCierran, type MotivoRevision } from "./estado";
import { asuntoDinero, lineaDinero, type ResultadoDinero } from "./dinero";

/** Cuando no se movió dinero (o no aplica), cada aviso lo dice para que el PO lo haga a mano. REQ-11317/11318 ponen la línea real. */
export const SIN_DINERO = "No se cobró ni se liberó nada. Hazlo a mano desde /admin/solicitudes si hace falta.";

const MOTIVOS: Record<MotivoRevision, string> = {
  sin_numero: "sin número de confirmación", sin_nombre: "sin nombre de quien confirma", fecha: "la fecha no coincide",
  hora: "la hora no coincide", personas: "las personas no coinciden", punto: "el punto de encuentro no coincide",
  nota: "dejó una nota (léela antes de cobrar)", precio: "no marcó que el precio se mantiene", // REQ-11375
  cancelacion: "el importe de cancelación de esta reserva se le dice antes de confirmarle", // REQ-11871
};

export interface Ref { folio: string; proveedor: string; viaje: string }

// REQ-11263: la solicitud quedó como borrador esperando el «sí B-…» del PO (gate B).
export const avisoPendiente = (r: Ref, faltantes: string[]) => ({
  asunto: `Solicitud de reserva ${r.folio} a ${r.proveedor}: espera tu «sí»`,
  texto: [`${r.folio} · ${r.viaje}`, `Quedó el correo de solicitud a ${r.proveedor} en la bandeja de borradores; sale con tu «sí B-…».`,
    faltantes.length ? `Datos que el convenio pide y el cliente no dio (van como «pendiente»): ${faltantes.join(", ")}.` : ""].filter(Boolean).join("\n"),
});

// REQ-11263: algo impidió pedirla; el PO decide.
export const avisoNoSalio = (r: Ref, motivo: string) => ({
  asunto: `No salió la solicitud de reserva ${r.folio} a ${r.proveedor}`,
  texto: `${r.folio} · ${r.viaje}\nNo se le pidió la reserva a ${r.proveedor}: ${motivo}.\nPídela a mano. ${SIN_DINERO}`,
});

// REQ-11370: el cliente dejó comentarios que no pasaron el filtro (montos o datos de cuenta): no salieron al proveedor.
export const avisoComentarios = (r: Ref) => ({
  asunto: `Solicitud ${r.folio}: comentarios del cliente sin enviar`,
  texto: `${r.folio} · ${r.viaje}\nLos comentarios del cliente traían montos o datos que no van al proveedor y no se le mandaron a ${r.proveedor}. Revísalos en /admin/solicitudes y, si hace falta, pásale lo necesario en el mismo hilo.`,
});

// REQ-11264: el proveedor respondió con el enlace.
// REQ-11317, REQ-11318: con `dinero`, la línea de lo que se cobró o liberó (o por qué no) reemplaza SIN_DINERO.
export function avisoRespuestaEnlace(r: Ref, p: { estado: "confirmada" | "revision" | "rechazada"; numero?: string; quien?: string; motivos?: MotivoRevision[]; nota?: string; cancelacion?: string }, dinero?: ResultadoDinero) {
  const titulo = p.estado === "confirmada" ? "confirmó" : p.estado === "rechazada" ? "no tiene lugar para" : "confirmó con diferencias";
  const lineas = [
    `${r.folio} · ${r.viaje}`,
    `${r.proveedor} ${titulo} la reserva (enlace del correo).`,
    p.numero ? `Número de confirmación: ${p.numero}` : "",
    p.quien ? `Quién: ${p.quien}` : "",
    p.motivos?.length ? `Revisar: ${p.motivos.map((m) => MOTIVOS[m]).join(", ")}. Habla con el cliente antes de cobrar.` : "",
    p.cancelacion ? `Cancelación y partes no reembolsables: ${p.cancelacion}` : "", // REQ-11871
    p.nota ? `Nota del proveedor: ${p.nota}` : "",
    dinero ? lineaDinero(dinero, p.numero) : SIN_DINERO,
    // REQ-12390
    p.estado === "revision" ? (motivosCierran(p.motivos) ? "Cuando el cliente acepte, cobra desde /admin/solicitudes: la reserva queda confirmada y le llega su comprobante."
      : "Si la cobras desde el panel solo le llega el recibo del pago: pídele al operador que confirme lo pedido y mándale el comprobante.") : "",
  ];
  const corto = { confirmada: "confirmó", rechazada: "no hay lugar", revision: "revisar" }[p.estado];
  return { asunto: (dinero && asuntoDinero(r, dinero)) || `Reserva ${r.folio}: ${r.proveedor} ${corto}`, texto: lineas.filter(Boolean).join("\n") };
}

// REQ-11266: el proveedor respondió por correo (nunca confirma).
// REQ-11318: un rechazo leído en un correo ya no cierra la solicitud: queda 'revision' (rechazo: true) y no libera solo.
export function avisoRespuestaCorreo(r: Ref, p: { estado: "rechazada" | "revision"; extracto: string; rechazo?: boolean }) {
  if (p.estado === "revision" && p.rechazo) return {
    asunto: `Reserva ${r.folio}: ${r.proveedor} parece decir que no hay lugar`,
    texto: [`${r.folio} · ${r.viaje}`, `${r.proveedor} respondió por correo que no hay lugar; queda en revisión (un correo es menos certero que el enlace).`,
      `Dijo: «${p.extracto.slice(0, 400)}»`, "Confírmalo con el proveedor o pídele usar el botón «No hay lugar»; si nadie confirma, al corte vence y se libera.",
      "No se liberó nada. Si ya es seguro, libera la retención desde /admin/solicitudes."].join("\n"),
  };
  const que = p.estado === "rechazada" ? "respondió que no hay lugar" : "respondió por correo; requiere revisión (un correo nunca confirma)";
  return {
    asunto: `Reserva ${r.folio}: ${r.proveedor} ${p.estado === "rechazada" ? "no hay lugar" : "revisar respuesta"}`,
    texto: [`${r.folio} · ${r.viaje}`, `${r.proveedor} ${que}.`, `Dijo: «${p.extracto.slice(0, 400)}»`,
      p.estado === "revision" ? "Pídele usar el botón «Confirmo» del correo (con su número de confirmación)." : "", SIN_DINERO].filter(Boolean).join("\n"),
  };
}

// REQ-11265: último recordatorio (escalar) y vencimiento.
export const avisoEscalar = (r: Ref, p: { corteAt: string; contacto: string }) => ({
  asunto: `Reserva ${r.folio}: ${r.proveedor} no ha respondido`,
  texto: `${r.folio} · ${r.viaje}\n${r.proveedor} no ha respondido y el plazo vence el ${p.corteAt.slice(0, 16).replace("T", " ")} UTC.\nSe le mandó el último recordatorio. Escala por WhatsApp o teléfono: ${p.contacto.trim() || "sin contacto en el expediente"}.`,
});
// REQ-11318: con `dinero`, lo que se liberó (o por qué no) reemplaza SIN_DINERO.
export const avisoVencida = (r: Ref, dinero?: ResultadoDinero) => ({
  asunto: (dinero && asuntoDinero(r, dinero)) || `Reserva ${r.folio}: venció sin respuesta de ${r.proveedor}`,
  texto: `${r.folio} · ${r.viaje}\n${r.proveedor} no confirmó a tiempo; la solicitud quedó «vencida» y sus enlaces ya no sirven.\n${dinero ? lineaDinero(dinero) : SIN_DINERO}`,
});

// REQ-11290: el saludo va aparte (saludoDe); aquí solo el cuerpo, de usted, de tú o en inglés.
const T = {
  es: { asunto: "Recordatorio", cuerpo: (h: string, ult: boolean) => `${ult ? "Último recordatorio: s" : "S"}eguimos esperando su respuesta a esta solicitud de reserva. Les pedimos responder antes del ${h} con los enlaces del correo anterior («Confirmo» con su número de confirmación, o «No hay lugar»).\n\nQuedamos atentos. Muchas gracias por su apoyo.` },
  esTu: { asunto: "Recordatorio", cuerpo: (h: string, ult: boolean) => `${ult ? "Último recordatorio: s" : "S"}eguimos esperando tu respuesta a esta solicitud de reserva. Te pedimos responder antes del ${h} con los enlaces del correo anterior («Confirmo» con tu número de confirmación, o «No hay lugar»).\n\nQuedamos atentos. ¡Muchas gracias!` },
  en: { asunto: "Reminder", cuerpo: (h: string, ult: boolean) => `${ult ? "Final reminder: w" : "W"}e are still waiting for your answer to this booking request. Please reply before ${h} using the links in the previous email ("I confirm" with your confirmation number, or "No availability").\n\nThank you very much for your help.` },
} as const;

/**
 * REQ-11265: recordatorio en el mismo hilo (sin enlaces nuevos: el token guardado es solo un hash). null si no se puede armar.
 * REQ-11290: con el saludo, el trato y la firma del método de ese proveedor (los mismos de la solicitud), y no sale si
 * revisarSeguimiento marca algo.
 */
export function armarRecordatorio(p: { proveedorId: string; saludo?: string | null; trato?: Trato; para: string[]; cc: string[]; folio: string; viaje: string; idioma: "es" | "en"; zonaHoraria: string; corteAt: string; numero: number; escalar: boolean; messageId: string | null }): Correo | null {
  const trato: Trato = p.trato ?? "usted";
  const t = p.idioma === "en" ? T.en : trato === "tu" ? T.esTu : T.es;
  const asunto = `Re: [${p.folio}] ${t.asunto} · ${p.viaje}`;
  const cuerpo = `${saludoDe({ saludo: p.saludo ?? null, idioma: p.idioma, trato })}\n\n${t.cuerpo(horaProveedor(p.corteAt, p.zonaHoraria), p.escalar)}`;
  if (traeDatosDeDinero(`${asunto}\n${cuerpo}`)) return null;
  const firma = firmaSeguimiento(p.proveedorId, p.idioma);
  if (bloqueosSolicitud(`${asunto}\n${cuerpo}\n${firma}`, [p.folio]).length) return null;
  const c = armarCorreo({ para: p.para, asunto, cuerpo, idioma: p.idioma, inReplyTo: p.messageId ?? undefined, firma });
  if (!c) return null;
  return { ...c, cc: [...c.cc, ...p.cc.filter((x) => !c.cc.includes(x))], idempotencyKey: `reserva-${p.folio}-recordatorio-${p.numero}` };
}
