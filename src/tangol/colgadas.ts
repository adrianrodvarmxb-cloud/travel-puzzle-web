/**
 * REQ-11345 · Revisa las reservas de Tangol colgadas en RESERVING (más de 15 min). Dependencias por parámetro: sin
 * `settle`, así que esta pieza no puede cobrar ni liberar. Solo lectura a Tangol (`GetBookingDetails`), guarda el
 * estado real en `OctoBooking` (de RESERVING a otro, una sola vez) y avisa al PO y al equipo.
 */
import { decideAfterDetails, type BookingDecision } from "./lib/booking-decision";
import type { BookingDetailsResult, MakeBookingInput } from "./lib/booking";
import type { TangolBookingStatus } from "./booking";
import { estaColgada, refDeUuid, resolverColgada } from "./lib/colgadas";

export interface ColgadasDeps {
  enabled: boolean;
  now: Date;
  /** Filas de OctoBooking con provider='tangol' y status='RESERVING'. */
  listReserving(): Promise<{ uuid: string; updatedAt: string }[]>;
  loadInput(ref: string): Promise<MakeBookingInput | null>;
  getBookingDetails(p: { bookingReference: string }): Promise<BookingDetailsResult>;
  /** Cambia el estado solo si sigue en RESERVING; false si otra corrida ya lo hizo. */
  marcar(uuid: string, status: TangolBookingStatus, supplierReference: string | null): Promise<boolean>;
  avisar(asunto: string, texto: string): Promise<unknown>;
}

export type ColgadasResult = { skipped: "disabled" } | { revisadas: number; fallidas: number };

// REQ-11345
export async function revisarColgadas(d: ColgadasDeps): Promise<ColgadasResult> {
  if (!d.enabled) return { skipped: "disabled" };
  let revisadas = 0, fallidas = 0;
  for (const row of await d.listReserving()) {
    const ref = refDeUuid(row.uuid);
    if (!ref || !estaColgada(row.updatedAt, d.now)) continue;
    try {
      const input = await d.loadInput(ref);
      let decision: BookingDecision = { action: "review", reason: "sin los datos de la solicitud para consultar a Tangol" };
      if (input) {
        const sent = { date: input.tour.date, adults: 0, children: 0, infants: 0 };
        for (const t of input.travellers) { if (t.ageBand === "ADU") sent.adults++; else if (t.ageBand === "CHD") sent.children++; else sent.infants++; }
        const details = await d.getBookingDetails({ bookingReference: input.bookingReference }).catch((e) => { console.error(`[tangol-colgadas] GetBookingDetails ${ref}:`, (e as Error).message); return null; });
        decision = decideAfterDetails(details, sent);
      }
      const r = resolverColgada(decision, ref);
      if (!(await d.marcar(row.uuid, r.status, r.supplierReference))) continue;
      await d.avisar(r.asunto, r.texto).catch((e) => console.error(`[tangol-colgadas] aviso ${ref}:`, (e as Error).message));
      revisadas++;
    } catch (e) {
      fallidas++;
      console.error(`[tangol-colgadas] ${ref}:`, (e as Error).message);
    }
  }
  return { revisadas, fallidas };
}
