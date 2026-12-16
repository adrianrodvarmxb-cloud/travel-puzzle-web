// REQ-11008 (lote 01). npx vitest run src/tangol/lib/booking-decision.req11008-l01.test.ts
import { describe, expect, it } from "vitest";
import { decideAfterMake } from "./booking-decision";
import type { MakeBookingResult } from "./booking";

// REQ-1555
describe("REQ-1555: Tangol confirma en línea con MakeBooking (gate A)", () => {
  it("REQ-1555: si MakeBooking responde confirmada con número, se cobra en ese momento, sin esperar confirmación manual del proveedor", () => {
    const r: MakeBookingResult = {
      outcome: "confirmed", bookingReference: "TP-1", bookingConfirmation: "TG-9", currency: "USD", totalRackAmount: 80, modoTest: true, tours: [], error: null,
    };
    expect(decideAfterMake(r, { date: "2027-02-10", adults: 2, children: 0, infants: 0 })).toEqual({
      action: "capture", bookingConfirmation: "TG-9", confirmation: { date: "2027-02-10", adults: 2, children: 0, infants: 0, amount: 80, currency: "USD" },
    });
  });
});
