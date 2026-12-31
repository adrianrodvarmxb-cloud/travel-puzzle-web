// REQ-11350, REQ-11351, REQ-11353, REQ-11354, REQ-11355: lo que /api/agente/cliente agrega a la respuesta base.
// npx vitest run src/agente/cliente-extra.test.ts
import { describe, expect, it } from "vitest";
import { enriquecerCliente, type DepsClienteExtra, type ViajeTitular } from "./cliente-extra";
import { lineaProveedor } from "./gestion-deps";

const v = (o: Partial<ViajeTitular>): ViajeTitular => ({ id: "r1", ref: "SOL-1", tripId: "trip-1", tripTitle: "Tour", date: "2026-12-20", time: "10:00", status: "paid", email: "ana@example.com", phone: "5550000000", ...o });
const deps = (o: Partial<DepsClienteExtra> = {}): DepsClienteExtra => ({
  ahora: new Date("2026-12-12T12:00:00Z"), siteUrl: "https://travelpuzzle.com.mx", freetour: true,
  viajes: async () => [v({})], solicitudes: async () => [], reservasApi: async () => new Map(), tours: async () => new Map(), terminos: async () => new Map(), zonas: async () => new Map(),
  freetourCandidatas: async () => [], ...o,
});

describe("enriquecerCliente (frente #1206)", () => {
  it("REQ-12341: el plazo del convenio se cuenta con la hora del destino", async () => {
    const politica = { type: "custom" as const, tiers: [{ daysBefore: 2, refundPct: 50 }] };
    const pct = async (zona: string | null) => {
      const out = await enriquecerCliente({ ok: true, reservas: [{ folio: "SOL-1" }] }, {}, deps({
        ahora: new Date("2026-12-18T06:00:00Z"), zonas: async () => new Map([["trip-1", zona]]), // faltan 44 h para las 10:00 en Shanghái
        terminos: async () => new Map([["trip-1", { cancelacion: "c", cambios: "b", politica }]]) }));
      return (out.reservas as { cancelacionYCambios: { cancelar: { reembolsoPct: number } } }[])[0].cancelacionYCambios.cancelar.reembolsoPct;
    };
    expect(await pct("Asia/Shanghai")).toBe(0);
    expect(await pct(null)).toBe(50);
  });
  it("REQ-11353: el estado con el proveedor entra al bloque `servicio` sin pisar lo de #1202", async () => {
    const out = await enriquecerCliente({ ok: true, reservas: [{ folio: "SOL-1", servicio: { confirmacionOperador: "OX1" } }] }, {}, deps({
      solicitudes: async () => [{ proveedorId: "exotic-escapes", estado: "confirmada", corteAt: null, confirmacionProveedor: "EX-9", createdAt: "2026-12-11", detalle: { puntoEncuentro: "Lobby" } }] }));
    expect(out.reservas![0].servicio).toEqual({ confirmacionOperador: "OX1", solicitudConOperador: { estado: "confirmada por el operador", numeroDelOperador: "EX-9", puntoDeEncuentro: "Lobby" } });
  });
  it("REQ-11355: boletos de OctoBooking.delivery (antes pases=null)", async () => {
    const delivery = JSON.stringify({ supplierReference: "BB-1", items: [{ kind: "voucher", qr: "QR1", pdfUrl: null }] });
    const out = await enriquecerCliente({ ok: true, reservas: [{ folio: "SOL-1" }] }, {}, deps({ reservasApi: async () => new Map([["r1", { provider: "bigbus-octo", status: "CONFIRMED", delivery }]]) }));
    expect(JSON.stringify(out.reservas![0].boletos)).toContain("QR1");
  });
  it("REQ-11350: Tangol (tripId de Tour) recibe la política de su tour; abierta, con la evaluación de hoy", async () => {
    const out = await enriquecerCliente({ ok: true, reservas: [{ folio: "SOL-1" }] }, {}, deps({ tours: async () => new Map([["trip-1", { availabilityRules: { options: [{ hoursCancelation: 48 }] }, cancellationPolicy: null }]]) }));
    expect(out.reservas![0].cancelacionYCambios).toMatchObject({ fuente: "tour", cancelar: { procede: true, reembolsoPct: 100 } });
  });
  it("REQ-11351: con tramos del convenio se decide con ellos; sin tramos, REQ-11835: el plazo que el cliente vio en la ficha", async () => {
    const conv = { cancelacion: "Sin cargo hasta 15 días antes.", cambios: "Sin gastos.", politica: { type: "custom" as const, tiers: [{ daysBefore: 15, refundPct: 100 }] } };
    const a = await enriquecerCliente({ ok: true, reservas: [{ folio: "SOL-1", cancelacionYCambios: { politica: "ficha", cancelar: { procede: true, reembolsoPct: 100 } } }] }, {}, deps({ terminos: async () => new Map([["trip-1", conv]]) }));
    expect(a.reservas![0].cancelacionYCambios).toMatchObject({ fuente: "convenio", cancelar: { procede: false }, politica: "Sin cargo hasta 15 días antes. Cambios: Sin gastos." });
    const { politica: _p, ...soloTexto } = conv;
    const b = await enriquecerCliente({ ok: true, reservas: [{ folio: "SOL-1", cancelacionYCambios: { politica: "ficha" } }] }, {}, deps({ terminos: async () => new Map([["trip-1", soloTexto]]) }));
    expect(b.reservas![0]).toMatchObject({ cancelacionYCambios: { fuente: "ficha", politica: "ficha" } });
    expect(b.reservas![0]).not.toHaveProperty("terminosDelOperador");
    const c = await enriquecerCliente({ ok: true, reservas: [{ folio: "SOL-1" }] }, {}, deps({ terminos: async () => new Map([["trip-1", soloTexto]]) }));
    expect(c.reservas![0]).toMatchObject({ terminosDelOperador: { cancelacion: "Sin cargo hasta 15 días antes." } });
  });
  it("REQ-11354: FREETOUR del titular con su liga; también si solo tiene FREETOUR; apagada la bandera, nada", async () => {
    const fila = { refNumber: "FT-1", email: "ana@example.com", phone: "+52 555 000 0000", eventDate: "2026-12-20", adults: 1, children: 0, status: "active", manageToken: "tk", paymentStatus: null, title: "Free tour", puntoDeEncuentro: null };
    const a = await enriquecerCliente({ ok: true, reservas: [{ folio: "SOL-1" }] }, { telefono: "5550000000" }, deps({ freetourCandidatas: async () => [fila] }));
    expect(a.reservasFreetour).toEqual([expect.objectContaining({ folio: "FT-1", ligaDeAutogestion: "https://travelpuzzle.com.mx/reserva/tk" })]);
    const b = await enriquecerCliente({ ok: false, pide: "folio_y_correo" }, { folio: "FT-1", correo: "ana@example.com" }, deps({ viajes: async () => [], freetourCandidatas: async () => [fila] }));
    expect(b).toMatchObject({ ok: true, via: "folio_y_correo", reservas: [], reservasFreetour: [{ folio: "FT-1" }] });
    const c = await enriquecerCliente({ ok: false, pide: "folio_y_correo" }, { folio: "FT-1", correo: "otro@x.com" }, deps({ freetourCandidatas: async () => [fila] }));
    expect(c).toEqual({ ok: false, pide: "folio_y_correo" });
    const d = await enriquecerCliente({ ok: true, reservas: [] }, { telefono: "5550000000" }, deps({ freetour: false, freetourCandidatas: async () => [fila] }));
    expect(d).not.toHaveProperty("reservasFreetour");
  });
  it("REQ-11353: si una lectura falla, esa parte no sale y la respuesta sigue", async () => {
    const out = await enriquecerCliente({ ok: true, reservas: [{ folio: "SOL-1" }] }, {}, deps({ solicitudes: async () => { throw new Error("d1"); }, reservasApi: async () => { throw new Error("d1"); } }));
    expect(out.reservas).toEqual([{ folio: "SOL-1" }]);
  });
  it("REQ-11348: la línea para el equipo dice qué pasó con la solicitud y con el proveedor", () => {
    expect(lineaProveedor({ solicitudes: { invalidadas: 1, confirmadas: 0 }, proveedor: "avisado" })).toBe("1 solicitud(es) al proveedor invalidada(s) (el enlace ya no confirma). Se le avisó al proveedor por su canal autorizado, en el hilo [TP-…].");
    expect(lineaProveedor({ solicitudes: { invalidadas: 0, confirmadas: 0 }, proveedor: "sin_canal", motivo: "sin canal autorizado: x" })).toMatch(/^NO se le escribió/);
  });
});
