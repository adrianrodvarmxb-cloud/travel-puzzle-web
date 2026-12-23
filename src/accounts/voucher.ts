/**
 * REQ-11365: I/O del voucher de Mi cuenta. Recibe sus dependencias por parámetro (DIP); la lógica vive en
 * `lib/voucher-view.ts`. Solo el titular (correo de la sesión) ve su reserva.
 */
import { accountVoucher, type AccountVoucherRequest } from "./lib/voucher-view";
import type { ProviderBookingRow } from "./lib/bookings";

export interface AccountVoucherDeps {
  findRequest(ref: string): Promise<(AccountVoucherRequest & { id: string; email: string }) | null>;
  findBooking(requestId: string): Promise<ProviderBookingRow | null>;
  /** Lo cobrado (pagos «paid») en centavos de MXN; null si nada. */
  paidCentavos(requestId: string): Promise<number | null>;
  marca: { logoUrl: string; siteUrl: string; whatsapp?: string; operador?: string };
}

// REQ-11365
export async function loadAccountVoucher(ref: string, sessionEmail: string, d: AccountVoucherDeps) {
  const email = sessionEmail.trim().toLowerCase();
  if (!email || !ref) return null;
  const r = await d.findRequest(ref);
  if (!r || r.email.trim().toLowerCase() !== email) return null;
  const booking = await d.findBooking(r.id);
  if (!booking) return null;
  return accountVoucher({ request: r, booking, centavos: await d.paidCentavos(r.id), marca: d.marca });
}
