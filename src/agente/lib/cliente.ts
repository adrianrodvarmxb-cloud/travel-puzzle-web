// Puro · REQ-11175 (retoma REQ-3356 y REQ-3357, PR #468 en borrador desde el 15-11-2026): servicio a clientes por Mila.
// Solo las solicitudes y pagos del titular verificado: por su número de WhatsApp o, si no coincide, por folio y correo
// juntos. Nunca notas internas, netos ni datos de otra persona. Con la retención en tarjeta (held/released, REQ-3483).
import { addonsFromNotes } from "@/trips/lib/addon-pick";
import { REQUEST_STATUS_LABEL, type RequestStatus } from "@/trips/lib/request";
import type { CancellationPolicy } from "@/trips/lib/cancel-policy";
import { evaluarPolitica } from "./politica";
import { hayPases, textoPases, type EntregaPases } from "@/booking/lib/pases";
import { etapaDinero, TEXTO_ETAPA, type Liquidacion } from "./devolucion";
import { carriesMinor, parseGuardianRecord } from "@/trips/lib/guardian";

export interface SolicitudCliente {
  id: string; ref: string; tripTitle: string; kind: string; status: string; date: string; endDate: string | null; optionName: string | null;
  adults: number; children: number; infants: number; email: string; phone: string;
  /** REQ-11181: para leer la política de su ficha y la hora de salida. */
  tripId?: string; time?: string;
  /** REQ-12341: zona horaria del destino (IANA), para contar el plazo. */
  zona?: string | null;
  /** REQ-11225: notas internas; de ellas solo sale la línea de adicionales elegidos (`addonsFromNotes`). */
  notes?: string;
  /** REQ-11411: confirmación del padre, madre o tutor guardada con la reserva (REQ-11410). */
  minorGuardian?: unknown;
}

/** REQ-11411: si la reserva lleva menores, Mila ve si el tutor ya confirmó (y cuándo y por dónde) o si falta pedirlo. */
// REQ-11411
export function tutorMenor(s: Pick<SolicitudCliente, "children" | "infants" | "minorGuardian">): { estado: "confirmado"; fecha: string; canal: string } | { estado: "pendiente" } | null {
  if (!carriesMinor(s)) return null;
  const g = parseGuardianRecord(s.minorGuardian);
  return g ? { estado: "confirmado", fecha: g.at, canal: g.channel } : { estado: "pendiente" };
}
export interface PagoCliente { requestId: string; kind: string; amountCentavos: number; currency: string; status: string; paidAt: Date | null; checkoutUrl: string; expiresAt: Date }
export type Verificacion = { ok: true; via: "telefono" | "folio_y_correo"; ids: string[] } | { ok: false; pide: "folio_y_correo" };

const digitos = (s: string) => s.replace(/\D/g, "");
// REQ-12255: número completo. Solo México se escribe de varias formas (10 dígitos, +52 o +521).
const internacional = (s: string) => { const d = digitos(s).replace(/^00/, ""); return d.length === 10 ? `52${d}` : d.replace(/^521(\d{10})$/, "52$1"); };
export const mismoTelefono = (a: string, b: string) => { const x = internacional(a); return x.length >= 11 && x === internacional(b); };

// REQ-11175 (REQ-3357)
export function verificarTitular(q: { telefono?: string; folio?: string; correo?: string }, solicitudes: SolicitudCliente[]): Verificacion {
  if (q.folio && q.correo) {
    const f = q.folio.trim().toUpperCase(), c = q.correo.trim().toLowerCase();
    const s = solicitudes.find((x) => x.ref.toUpperCase() === f && x.email.trim().toLowerCase() === c);
    if (s) return { ok: true, via: "folio_y_correo", ids: [s.id] };
  }
  if (q.telefono) {
    const ids = solicitudes.filter((x) => mismoTelefono(q.telefono!, x.phone)).map((x) => x.id);
    if (ids.length) return { ok: true, via: "telefono", ids };
  }
  return { ok: false, pide: "folio_y_correo" };
}

const KIND: Record<string, string> = { anticipo: "Anticipo", liquidacion: "Liquidación", total: "Pago total" };
const dinero = (centavos: number, moneda: string) => `$${(centavos / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${moneda}`;
const personas = (s: SolicitudCliente) => [s.adults && `${s.adults} adulto${s.adults === 1 ? "" : "s"}`, s.children && `${s.children} niño${s.children === 1 ? "" : "s"}`,
  s.infants && `${s.infants} infante${s.infants === 1 ? "" : "s"}`].filter(Boolean).join(", ");

// Lo que sigue, con el mismo texto que promete la ficha («Cómo funciona tu reserva», src/trips/lib/booking-steps.ts).
const SIGUE_RETENIDO = "Tu tarjeta está retenida, todavía sin cargo. Confirmamos el lugar con el operador: si hay lugar, se cobra el importe retenido y te enviamos tu confirmación; si no hay lugar, liberamos la retención por el mismo medio de pago (tu banco puede tardar unos días en reflejarlo).";
const SIGUE: Record<string, string> = {
  new: "Recibimos tu solicitud; revisamos precio y disponibilidad con el operador y te confirmamos por aquí.",
  contacted: "Estamos en contacto contigo para cerrar los detalles.",
  quoted: "Ya tienes tu cotización; para apartar, se paga con la liga de pago.",
  held: SIGUE_RETENIDO,
  paid: "Tu reserva está pagada; la confirmación con los datos del servicio llega por correo.",
  closed: "Esta solicitud está cerrada.",
};

// REQ-11338 (PO 12-12-2026, prueba real SOL-20261212-106D: «no dio el número de confirmación del proveedor ni fecha, hora y
// punto de encuentro»). Como Viator o GetYourGuide en «Mis reservas»: número de confirmación del operador, fecha y hora, y
// dónde presentarse (o recogida en hotel). Vale para todos los proveedores con reserva por API (tabla OctoBooking: Tangol,
// Big Bus/OCTO…) y los puntos de encuentro de la ficha. Solo lo que le toca al pasajero; nunca neto ni cuentas.
export interface ReservaOperador { provider: string; status: string; supplierReference: string | null }
export interface PuntoEncuentro { name: string; address?: string; instructions?: string }
// REQ-11338: los tours de catálogo (Tangol, FREETOUR) guardan el punto en Tour.meetingPoint {title, coordinates}; el título
// a veces trae «Horario de salida: … Punto de encuentro: …». Se toma lo que sigue a «Punto de encuentro:» (o todo el título).
export function puntoDeTour(mp: unknown): PuntoEncuentro[] {
  const t = mp && typeof mp === "object" ? String((mp as { title?: unknown }).title ?? "") : typeof mp === "string" ? mp : "";
  const m = /punto de encuentro\s*:\s*([\s\S]+)/i.exec(t);
  const limpio = (m ? m[1] : t).replace(/\s+/g, " ").trim();
  return limpio ? [{ name: limpio.slice(0, 300) }] : [];
}
export function datosServicio(s: SolicitudCliente, reserva: ReservaOperador | null | undefined, puntos: PuntoEncuentro[] | null | undefined, recogidaEnHotel = false) {
  const confirmada = reserva && ["CONFIRMED", "CONFIRMADA"].includes(String(reserva.status).toUpperCase()) && reserva.supplierReference;
  const donde = (puntos ?? []).filter((p) => p?.name).slice(0, 3)
    .map((p) => [p.name, p.address, p.instructions].map((x) => String(x ?? "").trim()).filter(Boolean).join(" · "));
  return {
    ...(confirmada && { confirmacionOperador: String(reserva!.supplierReference) }),
    ...(reserva && !confirmada && String(reserva.status).toUpperCase() !== "CANCELLED" && String(reserva.status).toUpperCase() !== "CANCELED" && { confirmacionOperador: "en trámite con el operador; llega por correo en cuanto confirme" }),
    ...(s.time?.trim() && { hora: s.time.trim() }),
    ...(donde.length && { puntoDeEncuentro: donde }),
    ...(recogidaEnHotel && { recogida: "Recogida en tu hotel; el operador confirma la hora exacta." }),
  };
}

// REQ-11338: lo que sigue de una reserva pagada, con sus datos (Mila lo dice tal cual): confirmación, cuándo y dónde.
const FECHA_LARGA = (iso: string) => { const [y, m, d] = iso.split("-").map(Number); const mes = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"][m - 1]; return y && mes && d ? `${d} de ${mes} de ${y}` : iso; };
export function queSiguePagada(s: SolicitudCliente, sv: ReturnType<typeof datosServicio>): string {
  const partes: string[] = [];
  if (sv.confirmacionOperador && !sv.confirmacionOperador.startsWith("en trámite")) partes.push(`Tu reserva está pagada y confirmada con el operador. Número de confirmación: ${sv.confirmacionOperador}.`);
  else partes.push(`Tu reserva está pagada.${sv.confirmacionOperador ? " El número de confirmación del operador te llega por correo en cuanto confirme." : ""}`);
  partes.push(`Cuándo: ${FECHA_LARGA(s.date)}${sv.hora ? `, a las ${sv.hora}` : ""}.`);
  if (sv.puntoDeEncuentro?.length) partes.push(`Punto de encuentro: ${sv.puntoDeEncuentro.join(" / ")}.`);
  if (sv.recogida) partes.push(sv.recogida);
  partes.push("Todo esto también te llega por correo.");
  return partes.join(" ");
}

// REQ-11175 (REQ-3356): lo que Mila puede decirle al titular de su reserva.
// REQ-11181: con la política de su ficha, si hoy procede cancelar o cambiar (solo mientras no esté cerrada).
// REQ-11187: con los boletos del proveedor (código por pasajero o pase por URL), de cualquier proveedor que los entregue.
// REQ-11214 (PO, 11-12-2026 00:05 CDMX: «Mila debe tener visibilidad de todo»): la etapa del dinero de cada reserva (retenida,
// cobrada, ya pagada al proveedor, devolución pedida o devuelta, reembolsada) para explicarle al titular en qué va su reembolso.
// `liq` undefined = no se pudo leer (no se inventa la etapa); null = sin registro del proveedor.
export function resumenReserva(s: SolicitudCliente, pagos: PagoCliente[], ahora: Date, politica?: CancellationPolicy | null, pases?: EntregaPases | null, liq?: Liquidacion | null, servicio?: ReturnType<typeof datosServicio>, via?: "telefono" | "folio_y_correo") {
  const evaluacion = politica && s.status !== "closed" ? evaluarPolitica(politica, { date: s.date, time: s.time, zona: s.zona }, ahora) : null;
  const mios = pagos.filter((p) => p.requestId === s.id).map((p) => ({ id: p.requestId, status: p.status, amountCentavos: p.amountCentavos, paymentIntent: null }));
  const etapa = liq === undefined ? null : etapaDinero(mios, liq);
  return {
    ...(etapa && { dinero: {
      etapa, explicacion: TEXTO_ETAPA[etapa],
      ...(liq?.devueltoCentavos ? { devueltoPorElOperador: dinero(liq.devueltoCentavos, "MXN") } : {}),
      ...(liq?.reembolsadoCentavos ? { reembolsado: dinero(liq.reembolsadoCentavos, "MXN") } : {}),
      regla: "El reembolso sale solo cuando el operador devuelve, y solo por el monto que devuelve.",
    } }),
    ...(evaluacion && { cancelacionYCambios: evaluacion }),
    ...(hayPases(pases) && { boletos: textoPases(pases) }),
    folio: s.ref, viaje: s.tripTitle, tipo: s.kind, estado: REQUEST_STATUS_LABEL[s.status as RequestStatus] ?? s.status,
    queSigue: s.status === "paid" && servicio && Object.keys(servicio).length ? queSiguePagada(s, servicio) : (SIGUE[s.status] ?? ""), // REQ-11338
    fecha: s.date, ...(s.endDate && { fechaFin: s.endDate }), opcion: s.optionName ?? "", personas: personas(s),
    ...(servicio && Object.keys(servicio).length ? { servicio } : {}), // REQ-11338
    ...(addonsFromNotes(s.notes) && { adicionales: addonsFromNotes(s.notes) }), // REQ-11225: solo esa línea, nunca las notas
    ...(tutorMenor(s) ? { tutorMenor: tutorMenor(s)! } : {}), // REQ-11411
    pagos: pagos.filter((p) => p.requestId === s.id).map((p) => {
      const base = { concepto: KIND[p.kind] ?? p.kind, monto: dinero(p.amountCentavos, p.currency) };
      if (p.status === "paid") return { ...base, estado: "pagado", fecha: p.paidAt ? p.paidAt.toISOString().slice(0, 10) : "" };
      if (p.status === "held") return { ...base, estado: "tarjeta retenida, sin cargo todavía" };
      if (p.status === "released") return { ...base, estado: "retención liberada, sin cargo" };
      if (p.status === "refunded") return { ...base, estado: "reembolsado al mismo medio de pago" }; // REQ-11193
      // REQ-12488 (F89): el teléfono lo escribe quien llena el formulario y nadie lo verifica; con solo eso no sale la liga.
      if (p.status === "pending" && p.expiresAt > ahora) return { ...base, estado: "pendiente", ...(via === "telefono"
        ? { comoPagar: "La liga de pago llegó a tu correo. Si no la encuentras, dame tu folio y el correo de la reserva y te la mando." }
        : { liga: p.checkoutUrl }) };
      if (p.status === "pending") return { ...base, estado: "liga vencida" };
      return { ...base, estado: p.status };
    }),
  };
}

// REQ-11175: bandera propia (AGENTE_CLIENTES_ON); con "false" la ruta responde 404.
export const clientesEncendido = (env: Record<string, string | undefined>) => env.AGENTE_CLIENTES_ON === "true";
/** REQ-11192: Mila ejecuta cambios de fecha y cancelaciones. REQ-11193: y libera retenciones (sin cargo). */
export const gestionEncendida = (env: Record<string, string | undefined>) => env.AGENTE_GESTION_ON === "true";
export const dineroEncendido = (env: Record<string, string | undefined>) => env.AGENTE_DINERO_ON === "true";
