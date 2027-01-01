// REQ-11350, REQ-11351, REQ-11353, REQ-11354, REQ-11355 (frente #1206). npx vitest run src/agente/lib/estado-proveedor.test.ts
import { describe, expect, it } from "vitest";
import { estadoConProveedor, freetourDelTitular, horaMexico, pasesDeReservaApi, politicaDeFicha, politicaDeTour, politicaVigente, resumenFreetour, type FilaFreetour, type FilaSolicitudProveedor } from "./estado-proveedor";
import { evaluarPolitica } from "./politica";

describe("REQ-11350: política de los tours de catálogo (Tangol vive en Tour)", () => {
  it("REQ-11350: horas de las opciones o «hasta N h» del texto, igual que la ficha", () => {
    expect(politicaDeTour({ availabilityRules: JSON.stringify({ options: [{ hoursCancelation: 48 }] }), cancellationPolicy: null }).politica).toEqual({ type: "custom", tiers: [{ daysBefore: 2, refundPct: 100 }] });
    expect(politicaDeTour({ availabilityRules: null, cancellationPolicy: "Sin cargo hasta 24 h antes." }).politica).toEqual({ type: "standard", tiers: [] });
    expect(politicaDeTour({ availabilityRules: null, cancellationPolicy: "Consultar con el operador" })).toEqual({ politica: null, texto: "Consultar con el operador" });
    expect(politicaDeTour(null)).toEqual({ politica: null, texto: null });
    const ev = evaluarPolitica(politicaDeTour({ availabilityRules: { options: [{ hoursCancelation: 48 }] } }).politica!, { date: "2026-12-20", time: "10:00" }, new Date("2026-12-12T12:00:00Z"));
    expect(ev.cancelar).toMatchObject({ procede: true, reembolsoPct: 100 });
  });
});

describe("REQ-11835: Mila dice la misma cancelación que la ficha", () => {
  const eval40 = (p: ReturnType<typeof politicaDeFicha>, date: string) => evaluarPolitica(p!, { date, time: "10:00" }, new Date("2026-12-12T12:00:00Z"));
  it("REQ-11835: Big Bus a 2 días devuelve el total aunque la fila diga «none» (Tony, 4-12-2026)", () => {
    const p = politicaDeFicha({ type: "none", tiers: [] }, { tripId: "x", agencyId: "cmw1i6ny60000psp7qpewtc21" });
    expect(eval40(p, "2026-12-14").cancelar).toMatchObject({ procede: true, reembolsoPct: 100 });
  });
  it("REQ-11835: con el colchón del acuerdo, Inca cierra 24 h antes que su proveedor", () => {
    const p = politicaDeFicha({ type: "custom", tiers: [{ daysBefore: 62, refundPct: 100 }, { daysBefore: 0, refundPct: 0 }] }, { tripId: "iwp-lim-01", agencyId: "ag-iwp" });
    expect(p!.tiers[0].daysBefore).toBe(63);
  });
  it("REQ-11835: Gran Lujo es caso por caso: ni los tramos de la ficha ni los generales del convenio", () => {
    const ficha = politicaDeFicha({ type: "custom", tiers: [{ daysBefore: 46, refundPct: 100 }] }, { tripId: "fch-fch-l01", agencyId: "ag-fch" });
    const v = politicaVigente({ convenio: { cancelacion: "x", cambios: "y", politica: { type: "custom", tiers: [{ daysBefore: 46, refundPct: 100 }] } }, ficha });
    expect(v.fuente).toBe("ficha");
    expect(eval40(v.politica, "2027-06-01")).toMatchObject({ segunProveedor: true, politica: expect.stringMatching(/por escrito/) });
    expect(eval40(v.politica, "2027-06-01").politica).not.toMatch(/%/);
  });
  it("REQ-11835: Tangol, la nota del operador o al menos 24 h", () => {
    const row = (externalId: number, h: number) => ({ providerId: "tangol", externalId, availabilityRules: { options: [{ hoursCancelation: h }] }, cancellationPolicy: null });
    expect(politicaDeTour(row(48, 24)).politica).toEqual({ type: "none", tiers: [] });
    expect(politicaDeTour(row(999999, 10)).politica).toEqual({ type: "standard", tiers: [] });
  });
  it("REQ-11835: una política ilegible no se inventa", () => { expect(politicaDeFicha("x", { tripId: "x", agencyId: null })).toBeNull(); });
});

describe("REQ-11351: la política del convenio manda sobre la ficha", () => {
  const ficha = { type: "standard" as const, tiers: [] };
  it("REQ-11351: convenio con tramos > ficha > tour; los términos en texto viajan siempre", () => {
    const conv = { cancelacion: "Sin cargo hasta 15 días", cambios: "Sin gastos", politica: { type: "custom" as const, tiers: [{ daysBefore: 15, refundPct: 100 }] } };
    expect(politicaVigente({ convenio: conv, ficha })).toMatchObject({ fuente: "convenio", politica: conv.politica, terminosConvenio: { cancelacion: "Sin cargo hasta 15 días" } });
    expect(politicaVigente({ convenio: { cancelacion: "x x x", cambios: "y y y" }, ficha })).toMatchObject({ fuente: "ficha", politica: ficha, terminosConvenio: { cancelacion: "x x x" } });
    expect(politicaVigente({ tour: ficha })).toMatchObject({ fuente: "tour", terminosConvenio: null });
    expect(politicaVigente({})).toMatchObject({ politica: null, fuente: null });
  });
});

const fila = (o: Partial<FilaSolicitudProveedor> & { detalle?: FilaSolicitudProveedor["detalle"] }): FilaSolicitudProveedor =>
  ({ proveedorId: "exotic-escapes", estado: "enviada", corteAt: "2026-12-13T18:00:00.000Z", confirmacionProveedor: null, createdAt: "2026-12-12T10:00:00.000Z", detalle: { fecha: "2027-03-10" }, ...o });

describe("REQ-11353: Mila ve el estado real con el proveedor", () => {
  it("REQ-11353: enviada con su fecha límite en hora de CDMX; confirmada con número y punto; sin lugar; vencida; cancelada", () => {
    expect(estadoConProveedor([fila({})])).toEqual({ estado: "enviada al operador; esperando su respuesta", respondeAMasTardar: "2026-12-13 12:00 (hora del centro de México)" });
    expect(estadoConProveedor([fila({ estado: "confirmada", confirmacionProveedor: "EX-1", detalle: { puntoEncuentro: "Lobby del hotel" } })]))
      .toEqual({ estado: "confirmada por el operador", numeroDelOperador: "EX-1", puntoDeEncuentro: "Lobby del hotel" });
    expect(estadoConProveedor([fila({ estado: "rechazada" })])?.estado).toMatch(/sin lugar/);
    expect(estadoConProveedor([fila({ estado: "vencida" })])?.estado).toMatch(/vencida/);
    expect(estadoConProveedor([fila({ estado: "vencida", detalle: { canceladaPorCliente: "x" } })])).toEqual({ estado: "cancelada por el viajero" });
    expect(estadoConProveedor([])).toBeNull();
    expect(horaMexico("nada")).toBe("");
  });
  it("REQ-11353: cambio de fecha pedido: la original confirmada sigue y el cambio va aparte, con su regla", () => {
    const r = estadoConProveedor([
      fila({ estado: "confirmada", confirmacionProveedor: "EX-1", createdAt: "2026-12-11T10:00:00.000Z" }),
      fila({ estado: "enviada", createdAt: "2026-12-12T10:00:00.000Z", detalle: { fecha: "2027-03-12", hora: "09:00", cambioDeFecha: { desde: "2027-03-10", desdeHora: "09:00" } } }),
    ]);
    expect(r).toMatchObject({ estado: "confirmada por el operador", numeroDelOperador: "EX-1",
      cambioDeFecha: { fechaPedida: "2027-03-12 09:00", fechaOriginal: "2027-03-10 09:00", estado: "enviada al operador; esperando su respuesta" } });
    expect(r?.cambioDeFecha?.regla).toMatch(/se conserva/);
  });
});

describe("REQ-11355: boletos de OctoBooking.delivery", () => {
  it("REQ-11355: Big Bus confirmada con QR y PDF da pases; sin confirmar, de Tangol (solo modoTest) o JSON malo, nada", () => {
    const delivery = JSON.stringify({ supplierReference: "BB-1", items: [{ kind: "voucher", qr: "QR123", pdfUrl: "https://x/v.pdf" }] });
    const p = pasesDeReservaApi({ provider: "bigbus-octo", status: "CONFIRMED", delivery }, "Big Bus Londres");
    expect(p?.servicios[0]).toMatchObject({ servicio: "Big Bus Londres", referenciaProveedor: "BB-1", codigos: [{ valor: "QR123" }], enlaces: [{ url: "https://x/v.pdf" }] });
    expect(pasesDeReservaApi({ provider: "bigbus-octo", status: "ON_HOLD", delivery }, "x")).toBeNull();
    expect(pasesDeReservaApi({ provider: "tangol", status: "CONFIRMED", delivery: '{"modoTest":false}' }, "x")).toBeNull();
    expect(pasesDeReservaApi({ provider: "bigbus-octo", status: "CONFIRMED", delivery: "{mal" }, "x")).toBeNull();
  });
});

describe("REQ-11187: Mila da los pases de una reserva de Extime (TourCMS)", () => {
  const pases = { proveedor: "TourCMS", descartados: 0, servicios: [{ servicio: "Versalles", referenciaProveedor: "TC-1", simbologia: "QR_CODE", codigos: [{ valor: "QR1" }, { valor: "QR2" }], enlaces: [] }] };
  const de = (d: unknown) => pasesDeReservaApi({ provider: "extime-tourcms", status: "CONFIRMED", delivery: JSON.stringify(d) }, "Versalles al amanecer");
  it("REQ-11187: entrega los códigos guardados por reserva", () => {
    expect(de({ pases, voucherUrl: "https://v/1" })?.servicios[0]).toMatchObject({ referenciaProveedor: "TC-1", codigos: [{ valor: "QR1" }, { valor: "QR2" }] });
  });
  it("REQ-11187: sin códigos, queda el voucher del operador; sin nada o con voucher no https, nada", () => {
    expect(de({ pases: null, voucherUrl: "https://v/1" })?.servicios[0]).toMatchObject({ servicio: "Versalles al amanecer", enlaces: [{ url: "https://v/1" }] });
    expect(de({ pases: { servicios: "mal" }, voucherUrl: "http://v/1" })).toBeNull();
  });
});

describe("REQ-11354: reservas de FREETOUR del titular", () => {
  const ft = (o: Partial<FilaFreetour> = {}): FilaFreetour => ({ refNumber: "FT-123", email: "ana@example.com", phone: "+52 55 5000 0000", eventDate: "2026-12-20", adults: 2, children: 1,
    status: "active", manageToken: "tok123", paymentStatus: null, title: "Free tour Centro Histórico", puntoDeEncuentro: "Catedral", ...o });
  it("REQ-11354: solo las del titular (teléfono, correo verificado o número + correo)", () => {
    const otra = ft({ refNumber: "FT-9", email: "otro@x.com", phone: "+52 55 1111 0000" });
    expect(freetourDelTitular([ft(), otra], { telefono: "5255 5000 0000" }).map((f) => f.refNumber)).toEqual(["FT-123"]);
    expect(freetourDelTitular([ft(), otra], { folio: "ft-9", correo: "OTRO@x.com" }).map((f) => f.refNumber)).toEqual(["FT-9"]);
    expect(freetourDelTitular([ft(), otra], { folio: "FT-9", correo: "ana@example.com" })).toEqual([]);
    expect(freetourDelTitular([ft(), otra], { correosVerificados: ["ANA@example.com"] }).map((f) => f.refNumber)).toEqual(["FT-123"]);
  });
  it("REQ-11354: con su liga de autogestión y la regla de cancelación de FREETOUR; sin datos de pago ni promoción", () => {
    const r = resumenFreetour(ft(), "https://travelpuzzle.com.mx/");
    expect(r).toMatchObject({ folio: "FT-123", estado: "confirmada", personas: "2 adultos, 1 niño", puntoDeEncuentro: "Catedral", ligaDeAutogestion: "https://travelpuzzle.com.mx/reserva/tok123" });
    expect(r.comoCambiarOCancelar).toMatch(/24 h/);
    expect(JSON.stringify(r)).not.toMatch(/email|phone|manageToken/);
  });
});
