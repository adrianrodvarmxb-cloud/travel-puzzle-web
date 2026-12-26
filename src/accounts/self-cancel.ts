/**
 * REQ-11398 · I/O de «Cancelar mi reserva» (Tangol) en Mi cuenta. Recibe sus dependencias por parámetro (DIP);
 * las reglas viven en `lib/self-cancel.ts` y la cancelación en `cancelTangolBooking` (REQ-10562, REQ-11343).
 * Solo el titular (correo de la sesión igual al de la solicitud) ve o cancela su reserva; a cualquier otro se le
 * responde igual que si no existiera (null), sin decir si el folio existe.
 */
import { cancelTangolBooking, type CancelDeps } from "../tangol/cancel";
import { tangolCancelWindow } from "../tangol/lib/cancel-decision";
import { porCliente, selfCancelCode, selfCancelPreview, type SelfCancelCode, type SelfCancelPreview } from "./lib/self-cancel";

export interface SelfCancelDeps {
  findOwner(ref: string): Promise<{ email: string } | null>;
  /** Dependencias nuevas por petición (`createTangolCancelDeps` guarda estado por folio). */
  cancelDeps(): Promise<CancelDeps>;
}

// REQ-12267
export async function esTitular(ref: string, sessionEmail: string, d: SelfCancelDeps): Promise<boolean> {
  const email = sessionEmail.trim().toLowerCase();
  if (!email || !ref) return false;
  const r = await d.findOwner(ref);
  return !!r && r.email.trim().toLowerCase() === email;
}

// REQ-11398
export async function previewSelfCancel(ref: string, sessionEmail: string, d: SelfCancelDeps): Promise<SelfCancelPreview | null> {
  if (!(await esTitular(ref, sessionEmail, d))) return null;
  const deps = await d.cancelDeps();
  if (!deps.enabled) return null;
  const b = await deps.loadBooking(ref);
  if (!b) return null;
  return selfCancelPreview(tangolCancelWindow(b, deps.now()));
}

// REQ-11398
export async function requestSelfCancel(ref: string, sessionEmail: string, d: SelfCancelDeps): Promise<SelfCancelCode | null> {
  if (!(await esTitular(ref, sessionEmail, d))) return null;
  const deps = await d.cancelDeps();
  if (!deps.enabled) return null;
  const r = await cancelTangolBooking(ref, porCliente(deps)).catch((e) => {
    console.error(`[mi-cuenta] cancelar ${ref}:`, (e as Error)?.message ?? e);
    return null;
  });
  return selfCancelCode(r);
}
