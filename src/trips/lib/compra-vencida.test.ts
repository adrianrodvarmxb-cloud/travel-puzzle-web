import { describe, expect, it } from "vitest";
import { compraVencida, sinPrecioVencido } from "./compra-vencida";
import { loadNearbyCandidates } from "@/companions/nearby-load";

const texto = "Precios para viajar en 2027 y comprar hasta el 15 de diciembre de 2026 (vigentes hasta el 20 de diciembre de 2027).";
const hoy = new Date("2026-12-23T12:00:00Z");

describe("REQ-11963: tarifa con la compra vencida", () => {
  it("REQ-11963: vence al día siguiente de la fecha límite (hora de México); sin fecha, no vence", () => {
    expect(compraVencida(texto, new Date("2026-12-16T03:00:00Z"))).toBe(false);
    expect(compraVencida(texto, hoy)).toBe(true);
    expect(compraVencida("Vigentes hasta el 20 de diciembre de 2026.", hoy)).toBe(false);
  });
  it("REQ-11963: vencida, el viaje queda sin precio que mostrar ni cobrar", () => {
    const t = { importantInfo: texto, priceFrom: 804, options: [{ id: "a", adult: 804, child: 600, infant: 0 }] };
    expect(sinPrecioVencido(t, hoy)).toMatchObject({ priceFrom: null, options: [{ id: "a", adult: null, child: null, infant: null }] });
    expect(sinPrecioVencido(t, new Date("2026-12-10T00:00:00Z"))).toBe(t);
  });
  it("REQ-11963: vencida, tampoco quedan suplementos con precio ni líneas con la tarifa vieja", () => {
    const t = { importantInfo: `Salidas diarias.\n${texto}\nHabitación sencilla desde: Turista 1216 USD.`, extras: [{ id: "individual", price: 412 }, { id: "monserrate", price: 0 }] };
    const r = sinPrecioVencido({ ...t, priceNote: "temporada más baja" }, hoy);
    expect(r.priceNote).toBe("");
    expect(r.importantInfo).toBe("Salidas diarias.");
    expect(r.extras).toEqual([{ id: "monserrate", price: 0 }]);
  });
  it("REQ-11963: «Arma tu viaje» tampoco sugiere el precio vencido", async () => {
    const row = { id: "1", slug: "c", kind: "circuito", titleEs: "C", countries: ["co"], cities: [], priceFrom: 804, currency: "USD", images: [], meetingPoints: [], durationDays: 8, agency: null, importantInfo: "comprar hasta el 1 de enero de 2020" };
    const [c] = await loadNearbyCandidates({ trip: { findMany: async () => [row] } } as never, { own: true, transport: true });
    expect(c.priceFrom).toBeNull();
  });
});
