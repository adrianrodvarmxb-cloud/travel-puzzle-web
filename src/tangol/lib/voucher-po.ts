/**
 * REQ-11346 · Voucher de Tangol cuando el PO cobra desde el panel un caso `needs_po` (o CONFIRM_FAILED): Tangol ya
 * confirmó (OctoBooking con número), pero el orquestador no mandó el voucher porque no se cobró solo (REQ-11325).
 * Reutiliza `voucherDesdeReserva` + `voucherTangol` con lo guardado (sin otra llamada a Tangol). Puro.
 */
import { tangolBookingInput, type TangolRequestForBooking } from "./booking-input";
import { voucherDesdeReserva, voucherTangol } from "./voucher";

export type SolicitudVoucherPO = TangolRequestForBooking & { tripTitle: string; firstName: string; time: string };
export interface ReservaGuardada { provider: string; status: string; supplierReference: string | null }

/** Estados en que Tangol confirmó la reserva (CONFIRM_FAILED = confirmó y falló solo nuestro cobro). */
const CONFIRMO = new Set(["CONFIRMED", "CONFIRM_FAILED"]);

// REQ-11346
export function voucherCobroPO(p: {
  solicitud: SolicitudVoucherPO; reservas: ReservaGuardada[]; centavos: number; marca: { logoUrl: string; siteUrl: string; whatsapp?: string };
}): { subject: string; html: string; text: string } | null {
  const reserva = p.reservas.find((r) => r.provider === "tangol" && CONFIRMO.has(r.status) && r.supplierReference?.trim());
  if (!reserva) return null;
  const input = tangolBookingInput(p.solicitud);
  if (!input) return null;
  const s = p.solicitud;
  return voucherTangol(voucherDesdeReserva({
    request: { ref: s.ref, tripTitle: s.tripTitle, optionName: s.optionName, date: s.date, time: s.time, hotel: s.hotel, language: s.language, firstName: s.firstName, adults: s.adults, children: s.children, infants: s.infants },
    input, made: null, bookingConfirmation: reserva.supplierReference!.trim(), centavos: p.centavos, tarifa: null, marca: p.marca,
  }));
}
