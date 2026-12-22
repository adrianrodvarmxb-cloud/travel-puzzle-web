// REQ-10570 / REQ-11150: matriz G6 de reservas de Tangol en ModoTest (adulto, niño, infante, fecha no ofrecida, opción
// sin tarifa y cancelación), para probar el flujo antes de encender la reserva automática en producción.
import { makeBookingPayload } from "./booking";
import { describe, expect, it } from "vitest";
import { planMatriz, evaluarCaso, primerDiaOfrecido, rechazoDeTangol, SERVICIO_INEXISTENTE } from "./matriz-g6";

const base = { tourId: 123, date: "2027-01-15", optionCode: "OPT1", fechaNoOfrecida: "2028-06-01", ref: "MATRIZ-1" };

describe("REQ-10570: plan de la matriz G6", () => {
  it("REQ-10570: arma 5 casos con su resultado esperado y viajeros de prueba (nunca datos de clientes)", () => {
    const casos = planMatriz(base);
    expect(casos.map((c) => [c.nombre, c.espera])).toEqual([
      ["adulto", "confirmed"], ["niño", "confirmed"], ["infante", "confirmed"], ["fecha no ofrecida", "rejected"], ["opción sin tarifa", "rejected"],
    ]);
    expect(casos[1].input.travellers.map((t) => t.ageBand)).toEqual(["ADU", "CHD"]);
    expect(casos[2].input.travellers.map((t) => t.ageBand)).toEqual(["ADU", "INF"]);
    expect(casos[3].input.tour.date).toBe("2028-06-01");
    expect(casos[4].input.tour.optionCode).not.toBe("OPT1");
    for (const c of casos) {
      expect(c.input.contactEmail).toMatch(/@travelpuzzle\.com\.mx$/);
      expect(c.input.bookingReference).toMatch(/^MATRIZ-1-/);
      expect(c.input.travellers.every((t) => t.lastName === "Prueba")).toBe(true);
    }
  });
});

describe("REQ-10570: evaluación de cada caso", () => {
  it("REQ-10570: pasa si el resultado es el esperado y la respuesta dice ModoTest", () => {
    expect(evaluarCaso("confirmed", { outcome: "confirmed", modoTest: true })).toEqual({ ok: true, fatal: false });
    expect(evaluarCaso("rejected", { outcome: "rejected", modoTest: true })).toEqual({ ok: true, fatal: false });
    expect(evaluarCaso("confirmed", { outcome: "doubtful", modoTest: true }).ok).toBe(false);
  });
  it("REQ-10570: si Tangol responde que NO fue ModoTest, es fatal (se cancela y se detiene la matriz)", () => {
    expect(evaluarCaso("confirmed", { outcome: "confirmed", modoTest: false })).toEqual({ ok: false, fatal: true });
  });
});

describe("REQ-10570: primer día ofrecido", () => {
  it("REQ-10570: toma el primer día con salida del calendario; sin días, null", () => {
    const cal = { start: 0, currency: "USD", months: [{ month: "2027-01", days: [{ date: "2027-01-01", bookable: false }, { date: "2027-01-05", bookable: true }] }] };
    expect(primerDiaOfrecido(cal as never)).toBe("2027-01-05");
    expect(primerDiaOfrecido(null)).toBeNull();
  });
});

describe("REQ-11150: el workflow de la matriz solo corre a mano y nunca en real", () => {
  it("REQ-11150: workflow_dispatch, valida el tour y el script nunca manda modoTest:false", async () => {
    const { readFileSync } = await import("node:fs");
    const wf = readFileSync(".github/workflows/tangol-matriz-g6.yml", "utf8");
    expect(wf).toMatch(/on:\n  workflow_dispatch:/);
    expect(wf).not.toMatch(/\n  push:|\n  schedule:/);
    const sc = readFileSync("src/scripts/tangol-matriz-g6.ts", "utf8");
    expect(sc).not.toMatch(/modoTest:\s*false/);
  });
});

describe("REQ-11150: el script corre en el runner (sin await de nivel superior)", () => {
  it("REQ-11150: todo el trabajo va dentro de main()", async () => {
    const { readFileSync } = await import("node:fs");
    const sc = readFileSync("src/scripts/tangol-matriz-g6.ts", "utf8");
    const fuera = sc.slice(0, sc.indexOf("async function main"));
    expect(fuera).not.toMatch(/\bawait\b/);
  });
});

describe("REQ-11160: la matriz prueba el TourType que se le indique", () => {
  it("REQ-11160: sin tipo deja el de siempre (OPTION=4 en la carga); con tipo 2 (SERVICE) lo lleva a cada caso", async () => {
    const { makeBookingPayload } = await import("./booking");
    const sin = planMatriz(base);
    expect(sin.every((c) => c.input.tour.type === undefined)).toBe(true);
    expect(makeBookingPayload(sin[0].input).tours[0].type).toBe(4);
    const con = planMatriz({ ...base, tipo: 2 });
    expect(con.every((c) => c.input.tour.type === 2)).toBe(true);
    expect(makeBookingPayload(con[0].input).tours[0].type).toBe(2);
  });
  it("REQ-11160: el workflow pide el tipo (0–4, por omisión 4) y el script lo valida antes de mandarlo", async () => {
    const { readFileSync } = await import("node:fs");
    const wf = readFileSync(".github/workflows/tangol-matriz-g6.yml", "utf8");
    expect(wf).toMatch(/tipo:/);
    expect(wf).toMatch(/default: "4"/);
    expect(wf).toMatch(/\^\[0-4\]\$/);
    const script = readFileSync("src/scripts/tangol-matriz-g6.ts", "utf8");
    expect(script).toMatch(/process\.argv\[3\]/);
  });
});

describe("REQ-11160: la matriz puede mandar la opción también en TourOption", () => {
  it("REQ-11160: con opcion «ambos» TourOption y TourOptionCode llevan el código; por omisión TourOption va vacío", async () => {
    const { makeBookingPayload } = await import("./booking");
    expect(makeBookingPayload(planMatriz(base)[0].input).tours[0].tourOption).toBe("");
    const t = makeBookingPayload(planMatriz({ ...base, tipo: 0, opcion: "ambos" })[0].input).tours[0];
    expect(t).toMatchObject({ type: 0, tourOption: "OPT1", tourOptionCode: "OPT1" });
    const wf = (await import("node:fs")).readFileSync(".github/workflows/tangol-matriz-g6.yml", "utf8");
    expect(wf).toMatch(/opcion:/);
    expect(wf).toMatch(/\^\(codigo\|ambos\|opcion\|descripcion\|tour\|vacio\)\$/);
  });
});

describe("REQ-11161: la matriz prueba el LanguageCode y el Currency de la reserva que se le indiquen", () => {
  it("REQ-11161: por omisión «ESP» y «USD»; con idioma «0» y moneda «1» la carga los lleva tal cual", async () => {
    const { makeBookingPayload } = await import("./booking");
    const sin = makeBookingPayload(planMatriz(base)[0].input);
    expect(sin).toMatchObject({ languageCode: "ESP", currency: "USD" });
    const con = planMatriz({ ...base, tipo: 2, idioma: "0", moneda: "1" });
    expect(con.every((c) => c.input.languageCode === "0" && c.input.currency === "1")).toBe(true);
    expect(makeBookingPayload(con[0].input)).toMatchObject({ languageCode: "0", currency: "1" });
  });
  it("REQ-11161: el workflow pide idioma y moneda (por omisión ESP y USD) y se los pasa al script", async () => {
    const { readFileSync } = await import("node:fs");
    const wf = readFileSync(".github/workflows/tangol-matriz-g6.yml", "utf8");
    expect(wf).toMatch(/idioma:[\s\S]*default: "ESP"/);
    expect(wf).toMatch(/moneda:[\s\S]*default: "USD"/);
    expect(wf).toMatch(/"\$IDIOMA" "\$MONEDA"/);
    const script = readFileSync("src/scripts/tangol-matriz-g6.ts", "utf8");
    expect(script).toMatch(/process\.argv\[5\]/);
    expect(script).toMatch(/process\.argv\[6\]/);
  });
});

describe("REQ-11161: la matriz prueba QuotationDate y TourLanguage", () => {
  it("REQ-11161: sin cotización no manda QuotationDate e idioma del tour 2; con ellos los lleva a cada caso", async () => {
    const { makeBookingPayload } = await import("./booking");
    const sin = makeBookingPayload(planMatriz(base)[0].input).tours[0];
    expect(sin.quotationDate).toBeUndefined();
    expect(sin.tourLanguage).toBe(2);
    const con = makeBookingPayload(planMatriz({ ...base, tipo: 0, cotizacion: "2026-12-10", idiomaTour: 0 })[0].input).tours[0];
    expect(con).toMatchObject({ type: 0, quotationDate: "2026-12-10", tourLanguage: 0 });
    const wf = (await import("node:fs")).readFileSync(".github/workflows/tangol-matriz-g6.yml", "utf8");
    expect(wf).toMatch(/\^\(hoy\|ahora\|fecha\|no\)\$/);
    expect(wf).toMatch(/"\$COTIZACION" "\$IDIOMA_TOUR" "\$PAX" "\$HORA" "\$ID_RESERVA" "\$MONEDA_TOUR" "\$VIAJEROS" "\$RECOGIDA" "\$DESDE" "\$FORMATO"/);
  });
  it("REQ-11161: por omisión los adultos van en Dbl; con pax «sgl» van en Sgl", async () => {
    const { makeBookingPayload } = await import("./booking");
    const t = (x?: "sgl" | "dbl") => makeBookingPayload(planMatriz({ ...base, paxIn: x })[1].input).tours[0];
    expect(t()).toMatchObject({ sgl: 0, dbl: 1, child: 1 });
    expect(t("sgl")).toMatchObject({ sgl: 1, dbl: 0, child: 1 });
  });
});

describe("REQ-11161: la matriz prueba otras formas de mandar la opción y la hora", () => {
  it("REQ-11161: «opcion» deja el código solo en TourOption; «descripcion» manda el nombre; la hora va en TourDate", async () => {
    const { makeBookingPayload } = await import("./booking");
    const t = (x: Parameters<typeof planMatriz>[0]) => makeBookingPayload(planMatriz(x)[0].input).tours[0];
    expect(t({ ...base, opcion: "opcion" })).toMatchObject({ tourOption: "OPT1", tourOptionCode: "" });
    expect(t({ ...base, opcion: "descripcion", descripcion: "Lagos" })).toMatchObject({ tourOption: "Lagos", tourOptionCode: "OPT1" });
    expect(t({ ...base, hora: "09:00" }).tourDate).toBe(`${base.date}T09:00:00`);
    expect(t(base).tourDate).toBe(base.date);
  });
});

describe("REQ-11161: la matriz puede mandar en TourId el código de la opción", () => {
  it("REQ-11161: por omisión TourId es el ID del tour; con idReserva «opcion» y código numérico va el código", async () => {
    const { makeBookingPayload } = await import("./booking");
    const t = (x: Parameters<typeof planMatriz>[0]) => makeBookingPayload(planMatriz(x)[0].input).tours[0];
    expect(t({ ...base, optionCode: "82" }).tourId).toBe("123");
    expect(t({ ...base, optionCode: "82", idReserva: "opcion", tipo: 4 })).toMatchObject({ tourId: "82", type: 4, tourOptionCode: "82" });
    expect(t({ ...base, idReserva: "opcion" }).tourId).toBe("123");
  });
});

describe("REQ-11161: TourId de la tarifa", () => {
  it("REQ-11161: el workflow acepta idReserva «tarifa» y el script toma el TourId de ListTourRate", async () => {
    const { readFileSync } = await import("node:fs");
    expect(readFileSync(".github/workflows/tangol-matriz-g6.yml", "utf8")).toMatch(/\^\(tour\|tarifa\|opcion\)\$/);
    const sc = readFileSync("src/scripts/tangol-matriz-g6.ts", "utf8");
    expect(sc).toMatch(/idDeTarifa\.set\(r\.TourOption, r\.TourId\)/);
    expect(sc).toMatch(/tourId: idServicio \?\? tourId/);
  });
});

describe("REQ-11161: moneda del tour y sin habitación", () => {
  it("REQ-11161: monedaTour 0 manda Currency 0; pax «none» deja Sgl y Dbl en 0", async () => {
    const { makeBookingPayload } = await import("./booking");
    const t = makeBookingPayload(planMatriz({ ...base, monedaTour: 0, paxIn: "none" })[0].input).tours[0];
    expect(t).toMatchObject({ currency: 0, sgl: 0, dbl: 0 });
    expect(makeBookingPayload(planMatriz(base)[0].input).tours[0].currency).toBe(1);
  });
});

describe("REQ-11161: viajeros de prueba completos", () => {
  it("REQ-11161: con viajerosCompletos cada viajero lleva fecha de nacimiento según su banda y documento; sin él, solo nombre", async () => {
    const { makeBookingPayload } = await import("./booking");
    const con = makeBookingPayload(planMatriz({ ...base, viajerosCompletos: true })[1].input).travellers;
    expect(con[0]).toMatchObject({ ageBand: "ADU", birthDate: "1985-05-10", docNumber: "TP000001", nationality: "MX" });
    expect(con[1]).toMatchObject({ ageBand: "CHD", birthDate: "2018-05-10" });
    const sin = makeBookingPayload(planMatriz(base)[0].input).travellers[0];
    expect(sin).toEqual({ ageBand: "ADU", firstName: "Viajero1", lastName: "Prueba" });
  });
});

describe("REQ-11161: lugar y hora de salida", () => {
  it("REQ-11161: con recogida la carga lleva PickUpLocation y PickUpTime; sin ella no", async () => {
    const { makeBookingPayload } = await import("./booking");
    const t = makeBookingPayload(planMatriz({ ...base, recogida: { lugar: "1234", hora: "09:00" } })[0].input).tours[0];
    expect(t).toMatchObject({ pickUpLocation: "1234", pickUpTime: "09:00" });
    expect(makeBookingPayload(planMatriz(base)[0].input).tours[0].pickUpLocation).toBeUndefined();
  });
});

describe("REQ-11161: opción vacía (formato de Hernán, 11-12-2026)", () => {
  it("REQ-11161: con opcion «vacio» TourOption y TourOptionCode van vacíos", async () => {
    const { makeBookingPayload } = await import("./booking");
    expect(makeBookingPayload(planMatriz({ ...base, opcion: "vacio" })[0].input).tours[0]).toMatchObject({ tourOption: "", tourOptionCode: "" });
  });
});

describe("REQ-11161: QuotationDate con hora", () => {
  it("REQ-11161: la carga acepta fecha y hora en QuotationDate y rechaza otros formatos", async () => {
    const { makeBookingPayload } = await import("./booking");
    expect(makeBookingPayload(planMatriz({ ...base, cotizacion: "2026-12-11T16:40:00" })[0].input).tours[0].quotationDate).toBe("2026-12-11T16:40:00");
    expect(() => makeBookingPayload(planMatriz({ ...base, cotizacion: "11/12/2026" })[0].input)).toThrow();
  });
});

describe("REQ-11161: formato del ejemplo de Tangol", () => {
  it("REQ-11161: con formatoTangol la carga lleva TourDate con −03:00, ResellerId, SupplierId y Timestamp; sin él, no", async () => {
    const { makeBookingPayload } = await import("./booking");
    const f = { offset: "-03:00", resellerId: "TP", supplierId: "0", timestamp: "2026-12-11T16:40:00-03:00" };
    const t = makeBookingPayload(planMatriz({ ...base, hora: "09:00", formatoTangol: f, cotizacion: "2026-12-11T16:40:00-03:00" })[0].input).tours[0];
    expect(t).toMatchObject({ tourDate: `${base.date}T09:00:00-03:00`, quotationDate: "2026-12-11T16:40:00-03:00", resellerId: "TP", supplierId: "0", timestamp: f.timestamp });
    expect(makeBookingPayload(planMatriz(base)[0].input).tours[0]).not.toHaveProperty("resellerId");
  });
});

describe("REQ-11161: viajero y ExternalReference como el ejemplo de Tangol", () => {
  it("REQ-11161: con formato Tangol el viajero lleva fechas con hora, emisión y vencimiento, y el tour su ExternalReference", () => {
    const [c] = planMatriz({ tourId: 275083, date: "2026-12-14", optionCode: "82", fechaNoOfrecida: "2028-08-01", ref: "MATRIZ-X", tipo: 4, opcion: "vacio", hora: "09:00", formatoTangol: { offset: "-03:00", resellerId: "TP", supplierId: "0", timestamp: "2026-12-11T19:29:00-03:00", externalReference: "MATRIZ-X" } });
    const p = makeBookingPayload(c.input);
    expect(p.travellers[0]).toMatchObject({ birthDate: "1985-05-10T00:00:00", docIssuedDate: "2020-01-01T00:00:00", docExpirationDate: "2030-01-01T00:00:00", hotel: "TravelerHotel" });
    expect(p.tours[0].externalReference).toBe("MATRIZ-X");
  });
});

describe("REQ-11301: ModoTest=false solo es fatal si Tangol confirmó", () => {
  it("REQ-11301: una respuesta de error con ModoTest=false no detiene la matriz (no hubo reserva)", () => {
    expect(evaluarCaso("rejected", { outcome: "rejected", modoTest: false })).toEqual({ ok: true, fatal: false });
    expect(evaluarCaso("confirmed", { outcome: "rejected", modoTest: false })).toEqual({ ok: false, fatal: false });
  });
  it("REQ-11301: confirmada con ModoTest=false sigue siendo fatal", () => {
    expect(evaluarCaso("confirmed", { outcome: "confirmed", modoTest: false })).toEqual({ ok: false, fatal: true });
  });
});

describe("REQ-11301: «opción sin tarifa» con formato Tangol", () => {
  it("REQ-11301: con formato Tangol el caso usa un id de servicio inexistente (la opción va vacía y no se puede falsear)", () => {
    const cs = planMatriz({ tourId: 275083, date: "2026-12-14", optionCode: "82", fechaNoOfrecida: "2028-08-01", ref: "M", opcion: "vacio", formatoTangol: { offset: "-03:00", resellerId: "CUENTA", supplierId: "0", timestamp: "2026-12-11T19:29:00-03:00" } });
    const c = cs.find((x) => x.nombre === "opción sin tarifa")!;
    expect(c.input.tour.tourId).toBe(SERVICIO_INEXISTENTE);
    expect(cs.find((x) => x.nombre === "adulto")!.input.tour.tourId).toBe(275083);
  });
  it("REQ-11301: sin formato Tangol sigue falseando el código de opción", () => {
    const c = planMatriz({ tourId: 58, date: "2026-12-14", optionCode: "82", fechaNoOfrecida: "2028-08-01", ref: "M" }).find((x) => x.nombre === "opción sin tarifa")!;
    expect(c.input.tour).toMatchObject({ tourId: 58, optionCode: "82-NO-EXISTE" });
  });
});
describe("REQ-11150: rechazo de Tangol entregado como error", () => {
  it("REQ-11150: «Tour Id not found» es un rechazo; un corte de red u otro error de Tangol, no", () => {
    expect(rechazoDeTangol("Pasarela respondió 400 (Tangol: Error code 02 - Tour Id not found)")).toBe(true);
    for (const m of ["fetch failed", "Pasarela respondió 502", "404 not found", "Pasarela respondió 400 (Tangol: Error code 01 - invalid date)"]) expect(rechazoDeTangol(m), m).toBe(false);
  });
});
