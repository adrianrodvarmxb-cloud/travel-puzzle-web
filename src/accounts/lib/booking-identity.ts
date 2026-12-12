/**
 * REQ-11075 (decisión 14 del PO, 4-12-2026: «opción 3 de una vez hagámoslo para todos los proveedores»): para reservar
 * o pagar en línea con cualquier proveedor hay que entrar (Google o enlace al correo). El correo de la reserva es el de
 * la sesión: así cada reserva llega con un correo verificado, como exige FREETOUR desde enero. Lógica pura.
 */
import { normEmail } from "./login-link";

export const DEFAULT_RETURN_TO = "/mi-cuenta/reservas";

// REQ-11075
export function isBookingLoginRequired(env: Record<string, string | undefined>): boolean {
  return env.BOOKING_LOGIN_REQUIRED === "true";
}

export type BookingIdentity = { ok: true; email: string } | { ok: false; reason: "login_required" };

// REQ-11075
export function bookingIdentity(i: { required: boolean; sessionEmail: string | null | undefined; bodyEmail: string | null | undefined }): BookingIdentity {
  const session = i.sessionEmail ? normEmail(i.sessionEmail) : null;
  if (i.required) return session ? { ok: true, email: session } : { ok: false, reason: "login_required" };
  return { ok: true, email: session ?? normEmail(i.bodyEmail ?? "") };
}

/** Base solo para comprobar que la ruta no sale del sitio (no se usa para armar URLs). */
const SAME_SITE_CHECK = "https://sitio.invalid";

/**
 * REQ-11075: ruta de regreso tras entrar; solo rutas del mismo sitio (evita redirecciones abiertas).
 * REQ-11277 (revisión de seguridad 11-12-2026, OWASP A01): el navegador descarta tabuladores y saltos de línea al leer
 * una URL, así que «/<TAB>/otro.com» terminaba en «//otro.com» (otro sitio). Se rechaza cualquier espacio o carácter de
 * control y, además, la ruta resuelta como la resuelve el navegador tiene que quedarse en el mismo origen.
 */
// REQ-11075 REQ-11277
export function safeReturnTo(raw: string | null | undefined): string {
  if (!raw || raw.length > 512 || !raw.startsWith("/") || raw.startsWith("//") || raw.includes("\\") || /^\/[^/]*:/.test(raw)) return DEFAULT_RETURN_TO;
  if (/[\s\u0000-\u001f\u007f]/.test(raw)) return DEFAULT_RETURN_TO; // REQ-11277
  try {
    if (new URL(raw, SAME_SITE_CHECK).origin !== SAME_SITE_CHECK) return DEFAULT_RETURN_TO; // REQ-11277
  } catch {
    return DEFAULT_RETURN_TO;
  }
  return raw;
}

/** REQ-11075: entrada a la cuenta que regresa al paso de reserva. */
// REQ-11075
export function loginUrlFor(returnTo: string | null | undefined): string {
  const volver = safeReturnTo(returnTo);
  return volver === DEFAULT_RETURN_TO ? "/mi-cuenta/entrar" : `/mi-cuenta/entrar?volver=${encodeURIComponent(volver)}`;
}
