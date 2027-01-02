import { describe, expect, it } from "vitest";
import { tokenAcompanante } from "@/itinerario/lib/link";
import type { FichaItinerario } from "@/itinerario/lib/view";
import { PROPUESTA_ON, leerPropuesta, tokenPropuesta, vistaPropuesta } from "./propuesta";

const ahora = new Date("2027-01-01T12:00:00Z");
const solicitud = { ref: "SOL-AAAA", status: "quoted", firstName: "Ana", tripTitle: "Japón 8 días", date: "2027-03-10", endDate: "2027-03-17", adults: 2, children: 1, infants: 0 };
const ficha = { title: "x", city: { name: "Tokio" }, country: { code: "JP", name: "Japón" }, provider: "x", meeting: { kind: "none", title: null }, facts: { durationMinutes: null, languages: [] }, whatToBring: [], cancellation: null, options: [], gallery: [], includes: ["Hotel", "Dudas: +81 3 0000 0000"], operator: "Operador X",
  itinerary: [{ day: 1, title: "Llegada", text: "Traslado con Operador X. Llama al +81 90 1234 5678." }] } as unknown as FichaItinerario & { itinerary: { day: number; title: string | null; text: string }[] };
const pago = (x: object = {}) => ({ kind: "total", amountCentavos: 4500000, status: "pending", expiresAt: new Date("2027-01-02T00:00:00Z"), checkoutUrl: "https://checkout.stripe.com/c/x", ...x });
const vista = (pagos: ReturnType<typeof pago>[], s = solicitud) => vistaPropuesta(s, ficha, pagos, ahora, "es");

describe("propuesta con enlace de pago", () => {
  it("REQ-12510: nace apagada", () => expect(PROPUESTA_ON).toBe(false));
  it("REQ-12510: con enlace vigente muestra el precio en pesos y el botón de pago", () => {
    expect(vista([pago()])).toMatchObject({ estado: "por_pagar", centavos: 4500000, pagoUrl: "https://checkout.stripe.com/c/x", viajeros: 3 });
  });
  it("REQ-12510: pagada, vencida o sin enlace no ofrecen pagar", () => {
    expect(vista([pago({ status: "paid" })])).toMatchObject({ estado: "pagada", pagoUrl: null });
    expect(vista([pago({ expiresAt: new Date("2026-12-31T00:00:00Z") })])).toMatchObject({ estado: "vencida", pagoUrl: null });
    expect(vista([pago({ status: "replaced" })])).toMatchObject({ estado: "por_confirmar", pagoUrl: null, centavos: null });
  });
  it("REQ-12510: una solicitud cancelada o reembolsada no tiene propuesta", () => {
    expect(vista([], { ...solicitud, status: "cancelled" })).toBeNull();
    expect(vista([pago({ status: "refunded" })])).toBeNull();
  });
  it("REQ-12510 REQ-12531: los días y lo que incluye van sin contacto del operador", () => {
    const v = vista([pago()])!;
    expect(JSON.stringify([v.dias, v.incluye])).not.toMatch(/\+81|Operador X/);
    expect(v.operador).toBe("Operado por Operador X");
  });
  it("REQ-12510: el enlace solo abre propuestas; un enlace de acompañante no sirve y al revés vence", async () => {
    const t = await tokenPropuesta("SOL-AAAA", ahora, "s");
    expect(await leerPropuesta(t, "s", ahora)).toBe("SOL-AAAA");
    expect(await leerPropuesta(t, "s", new Date("2027-03-01T00:00:00Z"))).toBeNull();
    expect(await leerPropuesta(await tokenAcompanante("SOL-AAAA", "2027-02-01", "s"), "s", ahora)).toBeNull();
  });
});
