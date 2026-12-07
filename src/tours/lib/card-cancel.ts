/** REQ-11140: qué tarjetas llevan «Cancelación gratis». Misma regla que la ficha (REQ-10655); sin dato, no sale. Puro. */
import { cancellationHours } from "./practical-info";
import { singleCancellation } from "@/ficha/lib/cancellation";

// REQ-11140
export function freeCancelIds(rows: Record<string, unknown>[]): string[] {
  return rows.filter((r) => {
    let rules: unknown = r.availabilityRules ?? null;
    if (typeof rules === "string") { try { rules = JSON.parse(rules); } catch { rules = null; } }
    const text = typeof r.cancellationPolicy === "string" ? r.cancellationPolicy : null;
    return singleCancellation({ structuredHours: cancellationHours(rules), text }).hours !== null;
  }).map((r) => String(r.id));
}
