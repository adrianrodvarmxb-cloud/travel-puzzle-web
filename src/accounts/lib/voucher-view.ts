import { horaSalida } from "@/tangol/lib/hora"; // REQ-12392
import { idiomaCompra } from "@/i18n/lib/locales"; // REQ-11537
/**
 * REQ-11365: el cliente vuelve a ver su voucher (Tangol) o su boleto (Big Bus) desde Mi cuenta. Puro: arma el mismo
 * HTML del correo con lo guardado (solicitud, `OctoBooking` y lo cobrado). Sin llamadas al proveedor.
 * Solo con la reserva confirmada por el proveedor; Tangol además ya cobrada (el voucher dice «Cobrado»).
 */
import { voucherTangol } from "@/tangol/lib/voucher";
import { buildTicketEmail } from "@/octo/lib/ticket-email";
import { personasEn } from "@/tangol/lib/voucher"; // REQ-11538
import type { Delivery } from "@/octo/lib/booking-flow";
import type { ProviderBookingRow } from "./bookings";

export interface AccountVoucherRequest {
  ref: string; tripTitle: string; optionName: string | null; date: string; time: string; hotel: string; language: string; firstName: string;
  adults: number; children: number; infants: number;
}

const hhmm = (s: string | null | undefined) => (s && /^\d{2}:\d{2}/.test(s) ? s.slice(0, 5) : null);

function paxEs(r: AccountVoucherRequest): string {
  const part = (n: number, one: string, many: string) => (n ? `${n} ${n === 1 ? one : many}` : "");
  return [part(r.adults, "adulto", "adultos"), part(r.children, "niño", "niños"), part(r.infants, "infante", "infantes")].filter(Boolean).join(", ");
}

// REQ-11365
export function accountVoucher(p: {
  request: AccountVoucherRequest;
  booking: ProviderBookingRow;
  centavos: number | null;
  marca: { logoUrl: string; siteUrl: string; whatsapp?: string; operador?: string };
}): { subject: string; html: string } | null {
  const { request: r, booking: b } = p;
  if (b.status !== "CONFIRMED") return null;
  if (b.provider === "tangol") {
    if (!b.supplierReference || !p.centavos || p.centavos <= 0) return null;
    const v = voucherTangol({
      lang: idiomaCompra(r.language) /* REQ-11537 */, ref: r.ref, firstName: r.firstName, tourTitle: r.tripTitle, optionName: r.optionName,
      date: r.date, time: horaSalida(hhmm(r.time)), adults: r.adults, children: r.children, infants: r.infants,
      bookingConfirmation: b.supplierReference, pickUpLocation: r.hotel.trim() || null, pickUpTime: null, centavos: p.centavos,
      hoursCancelation: null, logoUrl: p.marca.logoUrl, siteUrl: p.marca.siteUrl, ...(p.marca.whatsapp ? { whatsapp: p.marca.whatsapp } : {}),
    });
    return { subject: v.subject, html: v.html };
  }
  if (b.provider === "bigbus-octo") {
    let d: Delivery;
    try {
      d = JSON.parse(b.delivery ?? "") as Delivery;
    } catch {
      return null;
    }
    if (!d || !Array.isArray(d.items) || d.items.length === 0) return null;
    const lang = idiomaCompra(r.language); // REQ-11538
    const pax = [r.optionName, personasEn(lang, r.adults, r.children, r.infants)].filter(Boolean).join(" · ");
    const v = buildTicketEmail({ ref: r.ref, title: r.tripTitle, date: r.date, pax, firstName: r.firstName, logoUrl: p.marca.logoUrl, lang, ...(p.marca.whatsapp ? { whatsapp: p.marca.whatsapp } : {}), operador: p.marca.operador ?? null /* REQ-11622 */ }, d); // REQ-11191: el mismo WhatsApp del sitio en sus contactos
    return { subject: v.subject, html: v.html };
  }
  return null;
}
