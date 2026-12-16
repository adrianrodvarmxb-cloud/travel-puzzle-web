import { describe, it, expect, vi } from "vitest";
import { createTangolApi } from "@/tangol/api";
import { estadoOperadorCon } from "./estado-operador";
import { runTripEmails, type TripEmailDeps, type ViajeCandidato } from "./viajes-correos";

// INC-036 (reincidencia, 15-12-2026): el doble de #1250 devolvía «canceled» sin importar con qué se consultaba.
// Este imita la respuesta de Tangol por la pasarela: a SOL+OX no la reconoce (sin Status, con reqStatus de error) y a OX solo la da CANCELED.
function pasarelaTangol() {
  return vi.fn(async (_u: string, init?: RequestInit) => {
    const { payload } = JSON.parse(String(init!.body)) as { payload: { bookingReference?: string; bookingConfirmation?: string } };
    const json = payload.bookingReference
      ? { reqStatus: { Status: 1, InfoError: { ErrorCode: "404", ErrorMessage: "Booking not found" } } }
      : { Status: "CANCELED", BookingConfirmation: payload.bookingConfirmation, BookingReference: "SOL-20261212-106D", TravelDate: "2026-12-15T00:00:00", Total: "308.00", PaxName: "Ana Prueba" };
    return new Response(JSON.stringify(json), { status: 200 });
  });
}

const viaje: ViajeCandidato = {
  id: "req_1", ref: "SOL-20261212-106D", tripId: "tour_1", tripTitle: "Recoleta", optionName: "Regular", date: "2026-12-15", endDate: null, time: "15:30", hotel: "",
  firstName: "Ana", lastName: "Prueba", email: "ana@example.com", language: "es", consent: true,
  reserva: { provider: "tangol", status: "CONFIRMED", supplierReference: "OX2528", uuid: "ob-1" },
};

describe("REQ-11453: INC-036 reincidencia · candado con la respuesta real de Tangol", () => {
  it("REQ-11453: Tangol responde a SOL+OX «unknown» y a OX solo «cancelada» → no sale «Hoy es tu tour»", async () => {
    const f = pasarelaTangol();
    const tangol = createTangolApi({ config: { gatewayUrl: "https://pasarela.test", secret: "s" }, fetch: f as unknown as typeof fetch });
    const send = vi.fn(async () => undefined);
    const marks = new Set<string>();
    const d: TripEmailDeps = {
      now: new Date("2026-12-15T10:00:00Z"), remindersEnabled: true, reviewsEnabled: true, logoUrl: "https://tp.test/l.png",
      listCandidates: vi.fn(async () => [viaje]), contexto: vi.fn(async () => ({ zona: "America/Argentina/Buenos_Aires", detalle: null })),
      sentKinds: vi.fn(async () => new Set(marks)), markSent: vi.fn(async (r: string, k: string) => void marks.add(`${r}|${k}`)), send,
      estadoOperador: estadoOperadorCon({ tangol, octo: async () => null }),
      marcarCancelada: vi.fn(async () => true), avisarPO: vi.fn(async () => undefined), adminUrl: "https://tp.test/admin",
    };
    const r = await runTripEmails(d);
    expect(r).toMatchObject({ sent: 0, frenados: 1, sinVerificar: 0 });
    expect(send).not.toHaveBeenCalled();
    expect(d.marcarCancelada).toHaveBeenCalledTimes(1);
    expect(JSON.parse(String(f.mock.calls[0][1]!.body)).payload).toEqual({ bookingConfirmation: "OX2528", languageCode: 0 });
    // Control: con la consulta de #1250 (SOL+OX juntos) la misma pasarela da «unknown» → el recordatorio salía «sin verificar».
    expect((await tangol.getBookingDetails({ bookingReference: viaje.ref, bookingConfirmation: "OX2528" })).status).toBe("unknown");
  });
  it("REQ-11453: Big Bus sigue por OCTO; sin cliente → «unknown»", async () => {
    const octo = { getBooking: vi.fn(async () => ({ status: "CANCELLED" })) };
    const est = estadoOperadorCon({ tangol: null, octo: async () => octo });
    expect(await est({ ...viaje, reserva: { provider: "bigbus-octo", status: "CONFIRMED", supplierReference: null, uuid: "u-1" } })).toBe("canceled");
    expect(await est(viaje)).toBe("unknown");
    expect(await estadoOperadorCon({ tangol: null, octo: async () => null })({ ...viaje, reserva: { provider: "bigbus-octo", status: "CONFIRMED", supplierReference: null, uuid: "u-1" } })).toBe("unknown");
  });
});
