/**
 * REQ-11344 · Una retención cuya reserva ya está viva con el proveedor (Tangol o Big Bus en `OctoBooking`, o la
 * `ReservaSolicitud` confirmada por el proveedor sin API) NO se libera sola al día 7: el proveedor quedaría con una
 * reserva sin pago y el cliente recibiría «no pudimos confirmar». Tampoco se cobra sola (eso lo decide el PO): se le
 * avisa con urgencia los días 5 y 6, y al vencer. Puro: sin I/O ni reloj propio.
 */
import { formatMXN } from "./email";
import { HOLD_EXPIRY_DAYS, HOLD_NOTICE_DAYS } from "./hold-notices";
import { limiteRetencion } from "./held-po";

export interface ReservaOcto { provider: string; status: string; supplierReference: string | null }
export interface SolicitudProveedor { estado: string; confirmacionProveedor: string | null; proveedor: string | null }
export interface ReservaViva { proveedor: string; numero: string | null; estado: string }

/** Estados de `OctoBooking` en los que la reserva existe (o puede existir) en el sistema del proveedor. */
const OCTO_VIVA: Record<string, string> = {
  CONFIRMED: "confirmada",
  CONFIRM_FAILED: "confirmada (el cobro automático falló)",
  PENDING_REVIEW: "en revisión (puede estar viva con el proveedor)",
  RESERVING: "reservando sin respuesta (puede estar viva con el proveedor)",
  ON_HOLD: "apartada con el proveedor",
};
const NOMBRE: Record<string, string> = { tangol: "Tangol", "bigbus-octo": "Big Bus", "extime-tourcms": "Extime" }; // REQ-11174
const DAY = 86_400_000;

// REQ-11344
export function reservaVivaConProveedor(octo: ReservaOcto[], solicitudes: SolicitudProveedor[]): ReservaViva | null {
  const vivas: ReservaViva[] = [
    ...solicitudes.filter((s) => s.estado === "confirmada").map((s) => ({ proveedor: s.proveedor?.trim() || "proveedor sin API", numero: s.confirmacionProveedor?.trim() || null, estado: "confirmada por el proveedor" })),
    ...octo.filter((o) => o.status in OCTO_VIVA).map((o) => ({ proveedor: NOMBRE[o.provider] ?? o.provider, numero: o.supplierReference?.trim() || null, estado: OCTO_VIVA[o.status] })),
  ];
  // La que trae número de confirmación primero: es la que el PO necesita para cobrar o cancelar.
  return vivas.find((v) => v.numero) ?? vivas[0] ?? null;
}

/** Día del aviso urgente: 5 y 6; desde el 7 (vencida) un último aviso. null antes del día 5. */
// REQ-11344
export function diaAvisoConfirmada(heldAt: Date, now: Date): 5 | 6 | 7 | null {
  const age = (now.getTime() - heldAt.getTime()) / DAY;
  if (!Number.isFinite(age) || age < HOLD_NOTICE_DAYS) return null;
  if (age >= HOLD_EXPIRY_DAYS) return 7;
  return age >= HOLD_NOTICE_DAYS + 1 ? 6 : 5;
}

export interface AvisoConfirmadaInput {
  ref: string; tripTitle: string; centavos: number; heldAt: Date; adminUrl: string; dia: 5 | 6 | 7; viva: ReservaViva;
}

// REQ-11344
export function buildAvisoConfirmadaPO(i: AvisoConfirmadaInput): { asunto: string; texto: string } {
  const vencida = i.dia === 7;
  const asunto = vencida
    ? `VENCIDA ${i.ref}: el proveedor tiene la reserva y la retención llegó al día 7`
    : `URGENTE ${i.ref}: el proveedor ya confirmó y la tarjeta sigue retenida (día ${i.dia})`;
  const lineas = [
    asunto,
    "",
    `Viaje: ${i.tripTitle}`,
    `Proveedor: ${i.viva.proveedor}`,
    `Número del proveedor: ${i.viva.numero ?? "sin número todavía"}`,
    `Estado con el proveedor: ${i.viva.estado}`,
    `Retenido: ${formatMXN(i.centavos)}`,
    `Fecha límite de la retención: ${limiteRetencion(i.heldAt)}`,
    "",
    vencida
      ? "El barrido no la liberó porque el proveedor tiene la reserva. Stripe pudo haber soltado la retención: revisa hoy si se puede cobrar o si hay que cancelar con el proveedor."
      : "El barrido automático no la libera ni la cobra. Si no se cobra antes de la fecha límite, Stripe suelta la retención y el proveedor queda con una reserva sin pago. Cobra desde el panel o cancela con el proveedor.",
    `Panel: ${i.adminUrl}`,
  ];
  return { asunto, texto: lineas.join("\n") };
}
