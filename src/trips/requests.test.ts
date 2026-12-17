import { describe, it, expect, vi } from "vitest";
import { submitRequest, type RequestDeps } from "./requests";
import { requestInputSchema } from "./schemas/request";

const trip = {
  id: "t1", code: "TP-MX-E01-007", titleEs: "Clase de cocina", kind: "unica", currency: "MXN" as const, minNoticeHours: 24, path: "/viajes/mexico/x",
  options: [{ id: "g1", name: "En grupo", mode: "group" as const, adult: 1000, child: 600, infant: 0, childAgeMin: 3, childAgeMax: 11 }],
  availability: { weekdays: [5], slots: [{ time: "09:00", capacity: 10 }], closedDates: [], seasons: [] },
};
const input = requestInputSchema.parse({ kind: "reserva", tripId: "t1", date: "2027-03-05", time: "09:00", optionId: "g1", firstName: "Ana", lastName: "Pérez", email: "ana@example.com", phone: "+52 55 1234 5678", adults: 2, children: 1, childAges: [7], consent: true, guardian: true /* REQ-11410 */ });

function deps(over: Partial<RequestDeps> = {}): RequestDeps {
  return {
    now: new Date("2027-03-01T12:00:00Z"), random: () => "ab12cd", siteUrl: "https://travelpuzzle.com.mx", whatsapp: "525536490320",
    findTrip: vi.fn(async () => trip), save: vi.fn(async () => {}), sendCustomer: vi.fn(async () => {}), sendTeam: vi.fn(async () => {}), ...over,
  };
}

describe("submitRequest", () => {
  it("guarda con folio y estimado, y manda los dos correos", async () => {
    const d = deps();
    expect(await submitRequest(input, d)).toEqual({ ok: true, ref: "SOL-20270301-AB12" });
    expect(d.save).toHaveBeenCalledWith(expect.objectContaining({ ref: "SOL-20270301-AB12", tripId: "t1", estimate: 2600, currency: "MXN", status: "new", optionName: "En grupo" }));
    expect(d.sendCustomer).toHaveBeenCalledWith(expect.objectContaining({ to: "ana@example.com", subject: "Travel Puzzle / Solicitud de cotización" }));
    expect(d.sendTeam).toHaveBeenCalledWith(expect.objectContaining({ subject: expect.stringContaining("SOL-20270301-AB12") }));
  });
  it("fecha u horario que no opera: error claro y no guarda", async () => {
    const d = deps();
    expect(await submitRequest({ ...input, date: "2027-03-04" } as typeof input, d)).toEqual({ ok: false, error: "Esa fecha no está disponible. Elige otra." });
    expect(await submitRequest({ ...input, time: "11:00" } as typeof input, d)).toEqual({ ok: false, error: "Ese horario no está disponible." });
    expect(d.save).not.toHaveBeenCalled();
  });
  it("edad de niño fuera del rango de la opción", async () => {
    expect(await submitRequest({ ...input, childAges: [15] } as typeof input, deps())).toEqual({ ok: false, error: "Los niños de esta opción son de 3 a 11 años; los mayores cuentan como adultos." });
  });
  it("viaje no publicado o inexistente", async () => {
    expect(await submitRequest(input, deps({ findTrip: vi.fn(async () => null) }))).toEqual({ ok: false, error: "Este viaje ya no está disponible." });
  });
  it("si un correo falla, la solicitud igual queda guardada", async () => {
    const d = deps({ sendCustomer: vi.fn(async () => { throw new Error("resend"); }) });
    expect((await submitRequest(input, d)).ok).toBe(true);
    expect(d.save).toHaveBeenCalled();
  });

  it("REQ-11224: con la bandera, los adicionales elegidos se validan y suman al estimado; REQ-11225: van a notas y correos", async () => {
    const conExtras = { ...trip, extras: [
      { id: "individual", name: "Habitación individual", price: 300, perPerson: true },
      { id: "traslado", name: "Traslado privado", price: 500, perPerson: false },
      { id: "cena", name: "Cena de gala", price: 0, required: true },
      { name: "Vuelo interno", price: 0, quote: true },
    ] };
    const d = deps({ findTrip: vi.fn(async () => conExtras), addonsEnabled: true });
    const conIds = { ...input, addonIds: ["individual", "traslado", "cena", "x3", "nada"] } as typeof input;
    expect((await submitRequest(conIds, d)).ok).toBe(true);
    // 2600 base + 300 × 3 personas + 500 por grupo; la cena obligatoria no se elige y el vuelo «a consultar» no suma.
    expect(d.save).toHaveBeenCalledWith(expect.objectContaining({ estimate: 2600 + 900 + 500, notes: expect.stringContaining("Adicionales elegidos: Habitación individual") }));
    const saved = (d.save as ReturnType<typeof vi.fn>).mock.calls[0][0] as { notes: string };
    expect(saved.notes).toContain("Vuelo interno (a consultar)");
    expect(saved.notes).not.toContain("Cena de gala");
    expect(d.sendTeam).toHaveBeenCalledWith(expect.objectContaining({ text: expect.stringContaining("Adicionales: Habitación individual") }));
    expect(d.sendCustomer).toHaveBeenCalledWith(expect.objectContaining({ text: expect.stringContaining("Adicionales: Habitación individual") }));
  });
  it("REQ-11226: con la bandera apagada, los adicionales elegidos se ignoran (estimado y notas como hoy)", async () => {
    const conExtras = { ...trip, extras: [{ id: "individual", name: "Habitación individual", price: 300, perPerson: true }] };
    const d = deps({ findTrip: vi.fn(async () => conExtras) });
    await submitRequest({ ...input, addonIds: ["individual"] } as typeof input, d);
    const saved = (d.save as ReturnType<typeof vi.fn>).mock.calls[0][0] as Record<string, unknown>;
    expect(saved.estimate).toBe(2600);
    expect(saved).not.toHaveProperty("notes");
  });
});

describe("REQ-11410: la confirmación del tutor se guarda con la solicitud", () => {
  it("REQ-11410: con un niño, la fila lleva minorGuardian con canal «solicitud» y la hora del servidor", async () => {
    const d = deps();
    await submitRequest(input, d);
    expect(d.save).toHaveBeenCalledWith(expect.objectContaining({ minorGuardian: expect.objectContaining({ channel: "solicitud", at: "2027-03-01T12:00:00.000Z", lang: "es", confirmed: true }) }));
  });
  it("REQ-11410: sin menores, la fila no lleva la columna", async () => {
    const d = deps();
    await submitRequest({ ...input, children: 0, childAges: [], guardian: false }, d);
    const row = (d.save as ReturnType<typeof vi.fn>).mock.calls[0][0] as Record<string, unknown>;
    expect("minorGuardian" in row).toBe(false);
  });
});

describe("REQ-11458: el estimado del correo de la solicitud lleva pesos finales y la moneda del proveedor", () => {
  it("REQ-11458: viaje en USD → «MXN $… (Equivale a $… USD)» en el correo; sin tipo de cambio, la moneda del viaje", async () => {
    const usd = { ...trip, currency: "USD" as const };
    const d = deps({ findTrip: vi.fn(async () => usd), fx: async () => ({ USD: 18, EUR: 20, date: "2026-12-17" }) });
    expect((await submitRequest(input, d)).ok).toBe(true);
    const mail = (d.sendCustomer as ReturnType<typeof vi.fn>).mock.calls[0][0] as { text: string };
    // 2600 USD × 18 × 1.03 = 48,204
    expect(mail.text).toContain("MXN $48,204");
    expect(mail.text).toMatch(/Equivale a \$2,600 USD/);
    const sin = deps({ findTrip: vi.fn(async () => usd) });
    await submitRequest(input, sin);
    expect(((sin.sendCustomer as ReturnType<typeof vi.fn>).mock.calls[0][0] as { text: string }).text).toContain("2,600");
  });
});
