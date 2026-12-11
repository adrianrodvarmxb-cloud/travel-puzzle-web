// I/O · REQ-11202: guarda el consentimiento que el cliente marcó al reservar. Nunca lanza: la reserva ya está hecha.
import { CONSENT_METHOD_BOOKING, CONSENT_VERSION, consentToRecord } from "./lib/consent";
import type { MarketingRepo } from "./repository";

// REQ-11202
export async function recordBookingConsent(
  raw: unknown,
  email: string,
  deps: { enabled: boolean; repo: Pick<MarketingRepo, "recordConsent">; now: Date },
): Promise<"saved" | "skipped" | "failed"> {
  if (!consentToRecord(raw, deps.enabled)) return "skipped";
  try {
    await deps.repo.recordConsent(email, { version: CONSENT_VERSION, method: CONSENT_METHOD_BOOKING, now: deps.now.toISOString() });
    return "saved";
  } catch (e) {
    console.error("[marketing] no se guardó el consentimiento:", (e as Error).message);
    return "failed";
  }
}
