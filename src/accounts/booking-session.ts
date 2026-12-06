/**
 * REQ-11075: I/O de la regla «cuenta obligatoria para reservar»: lee la sesión de Auth.js y la variable del Worker y
 * aplica `bookingIdentity` (lógica pura en `lib/booking-identity.ts`).
 */
import { bookingIdentity, isBookingLoginRequired, type BookingIdentity } from './lib/booking-identity';

// REQ-11075
export async function sessionIdentity(bodyEmail: string | null | undefined): Promise<BookingIdentity> {
  const required = isBookingLoginRequired(process.env as Record<string, string | undefined>);
  // Con la regla apagada, todo como antes de REQ-11075 (sin leer la sesión).
  if (!required) return bookingIdentity({ required, sessionEmail: null, bodyEmail });
  const { auth } = await import('@/lib/auth'); // carga perezosa: quien importa este módulo no arrastra next-auth
  const session = await auth().catch(() => null);
  return bookingIdentity({ required, sessionEmail: session?.user?.email ?? null, bodyEmail });
}
