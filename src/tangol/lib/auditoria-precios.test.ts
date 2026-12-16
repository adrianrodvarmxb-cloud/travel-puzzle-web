// REQ-11322: auditoría de precios de Tangol (ModoTest) contra la cotización del sitio. npx vitest run src/tangol/lib/auditoria-precios.test.ts
import { describe, expect, it } from "vitest";
import type { TangolRates } from "./schemas";
import {
  anomaliasDeTarifas,
  casosAuditoria,
  entradaAuditoria,
  filaAuditoria,
  normalizaMoneda,
  opcionesConServicio,
  primerDiaDeOpcion,
  resumenAuditoria,
  tablaAuditoria,
  veredictoPrecio,
} from "./auditoria-precios";

/** Tarifas públicas como las deja `parseTourRates`. A: niño y dos rangos, con id de servicio; B: sin niño; C: sin id de servicio. */
const rates: TangolRates = {
  tourId: 2490,
  currency: "USD",
  discarded: 0,
  options: [
    { code: "A", description: "Salida de mañana", startTime: "08:00", minRate: null, hoursBooking: 24, hoursCancelation: 48, operationDaysRaw: "Lunes, Miércoles y Viernes" },
    { code: "B", description: "Salida de tarde", startTime: "14:00", minRate: null, hoursBooking: 24, hoursCancelation: 48, operationDaysRaw: null },
    { code: "C", description: "Sin servicio", startTime: null, minRate: null, hoursBooking: null, hoursCancelation: null, operationDaysRaw: null },
  ],
  rates: [
    { option: "A", serviceId: 501, currency: "USD", paxFrom: 1, paxTo: 3, rackAdult: 100, rackChild: 50, rackInfant: 0, validFrom: "2026-12-01", validTo: "2027-03-31" },
    { option: "A", serviceId: 501, currency: "USD", paxFrom: 4, paxTo: 10, rackAdult: 90, rackChild: 45, rackInfant: 0, validFrom: "2026-12-01", validTo: "2027-03-31" },
    { option: "B", serviceId: 502, currency: "USD", paxFrom: 1, paxTo: 10, rackAdult: 120, rackChild: null, rackInfant: null, validFrom: "2026-12-01", validTo: "2027-03-31" },
    { option: "C", currency: "1", paxFrom: 1, paxTo: 10, rackAdult: 10, rackChild: null, rackInfant: null, validFrom: null, validTo: null },
  ],
  blackouts: [{ from: "2026-12-24", to: "2026-12-25" }],
};
const now = new Date("2026-11-28T15:00:00Z");

describe("REQ-11322: casos y opciones que se auditan", () => {
  it("REQ-11322: 1 adulto y 2 adultos siempre; 2 adultos + 1 niño solo si la tarifa trae precio de niño", () => {
    expect(casosAuditoria(false).map((c) => c.nombre)).toEqual(["1 adulto", "2 adultos"]);
    expect(casosAuditoria(true)).toEqual([
      { nombre: "1 adulto", adults: 1, children: 0, infants: 0 },
      { nombre: "2 adultos", adults: 2, children: 0, infants: 0 },
      { nombre: "2 adultos + 1 niño", adults: 2, children: 1, infants: 0 },
    ]);
  });

  it("REQ-11322: solo se reservan las opciones con id de servicio; la que no lo trae es anomalía «sin serviceId»", () => {
    const ops = opcionesConServicio(rates);
    expect(ops.map((o) => [o.code, o.serviceId, o.tieneNino])).toEqual([["A", 501, true], ["B", 502, false]]);
    const an = anomaliasDeTarifas(rates);
    expect(an).toContainEqual({ tipo: "sin-serviceId", tourId: 2490, opcion: "C", texto: "la opción C (Sin servicio) no trae id de servicio en las tarifas: el sitio no la puede reservar" });
    expect(an).toContainEqual({ tipo: "moneda-rara", tourId: 2490, opcion: "C", texto: "tarifa de la opción C con moneda «1» (el sitio cotiza en USD)" });
  });

  it("REQ-11322: con dos ids de servicio en la misma opción se avisa (conDatosDeTarifas toma la primera tarifa)", () => {
    const dos: TangolRates = { ...rates, rates: [...rates.rates, { option: "A", serviceId: 777, currency: "USD", paxFrom: 1, paxTo: 10, rackAdult: 80, rackChild: 40, rackInfant: 0, validFrom: "2027-04-01", validTo: "2027-12-31" }] };
    expect(anomaliasDeTarifas(dos)).toContainEqual({ tipo: "varios-serviceId", tourId: 2490, opcion: "A", texto: "la opción A tiene 2 ids de servicio (501, 777): la reserva usa el primero aunque no sea la tarifa vigente" });
  });

  it("REQ-11322: el primer día de cada opción es ≥ hoy + N días y la opción sale ese día (isDateBookable)", () => {
    // Hoy 28-11 + 3 días = 1-12 (martes). A opera lunes, miércoles y viernes: su primer día es el miércoles 2-12; B sale todos los días.
    expect(primerDiaDeOpcion(rates, "A", { now, desde: 3 })).toBe("2026-12-02");
    expect(primerDiaDeOpcion(rates, "A", { now, desde: 5 })).toBe("2026-12-04");
    expect(primerDiaDeOpcion(rates, "B", { now, desde: 3 })).toBe("2026-12-01");
    expect(primerDiaDeOpcion({ ...rates, blackouts: [{ from: "2026-11-01", to: "2027-12-31" }] }, "A", { now, desde: 3 })).toBeNull();
  });
});

describe("REQ-11322: comparación y veredicto (misma regla que el cobro, REQ-11321)", () => {
  it("REQ-11322: igual al centavo = OK; más barato hasta 2 % o 1 unidad = ≤2 %; más caro o más barato que eso = ROJO", () => {
    expect(veredictoPrecio({ total: 15, currency: "USD" }, { total: 15, currency: "USD" })).toBe("OK");
    expect(veredictoPrecio({ total: 15, currency: "USD" }, { total: 14.99, currency: "USD" })).toBe("≤2 %");
    expect(veredictoPrecio({ total: 15, currency: "USD" }, { total: 14, currency: "USD" })).toBe("≤2 %"); // 1 unidad
    expect(veredictoPrecio({ total: 15, currency: "USD" }, { total: 13.5, currency: "USD" })).toBe("ROJO");
    expect(veredictoPrecio({ total: 15, currency: "USD" }, { total: 15.01, currency: "USD" })).toBe("ROJO");
    expect(veredictoPrecio({ total: 200, currency: "USD" }, { total: 196.5, currency: "USD" })).toBe("≤2 %"); // 2 % de 200 = 4
    expect(veredictoPrecio({ total: 15, currency: "USD" }, { total: 15, currency: "ARS" })).toBe("ROJO");
    expect(veredictoPrecio({ total: 15, currency: "USD" }, { total: null, currency: null })).toBe("ROJO");
  });

  it("REQ-11322: la moneda «1» de Tangol se lee como USD al comparar (y queda como anomalía aparte)", () => {
    expect(normalizaMoneda("1")).toBe("USD");
    expect(normalizaMoneda("usd")).toBe("USD");
    expect(normalizaMoneda(null)).toBeNull();
    expect(veredictoPrecio({ total: 15, currency: "1" }, { total: 15, currency: "USD" })).toBe("OK");
  });

  it("REQ-11322: la fila trae sitio, Tangol, diferencia y veredicto; un error de Tangol va con su texto literal", () => {
    const f = filaAuditoria({ tourId: 2490, opcion: "A", caso: "2 adultos", fecha: "2026-12-04", sitio: { total: 200, currency: "USD" }, tangol: { outcome: "confirmed", totalRackAmount: 199.98, currency: "USD", error: null, modoTest: true } });
    expect(f).toMatchObject({ sitio: 200, tangol: 199.98, diferencia: -0.02, veredicto: "≤2 %", monedaTangol: "USD" });
    const e = filaAuditoria({ tourId: 2490, opcion: "A", caso: "1 adulto", fecha: "2026-12-04", sitio: { total: 100, currency: "USD" }, tangol: { outcome: "rejected", totalRackAmount: null, currency: null, error: { code: "07", message: "Error when make booking." }, modoTest: null } });
    expect(e).toMatchObject({ sitio: 100, tangol: null, diferencia: null, veredicto: "ERROR", nota: "07 Error when make booking." });
    const s = filaAuditoria({ tourId: 2490, opcion: "B", caso: "2 adultos + 1 niño", fecha: "2026-12-01", sitio: null, sinCotizacion: "no-children" });
    expect(s).toMatchObject({ sitio: null, tangol: null, veredicto: "SIN COTIZACIÓN", nota: "no-children" });
  });
});

describe("REQ-11322: entrada de MakeBooking, tabla y resumen", () => {
  it("REQ-11322: la entrada SIEMPRE es ModoTest, en USD, con los viajeros del caso (adultos y niños con banda) y el formato del sitio", () => {
    const e = entradaAuditoria({ tourId: 2490, optionCode: "A", optionName: "Salida de mañana", date: "2026-12-04", ref: "TP-AUD-1-A-3", caso: { nombre: "2 adultos + 1 niño", adults: 2, children: 1, infants: 0 } });
    expect(e.modoTest).toBe(true);
    expect(e.currency).toBe("USD");
    expect(e.tour).toMatchObject({ tourId: 2490, optionCode: "A", optionName: "Salida de mañana", date: "2026-12-04", currency: 1, tourLanguage: 2 });
    expect(e.travellers.map((t) => t.ageBand)).toEqual(["ADU", "ADU", "CHD"]);
    expect(e.travellers[0]).toMatchObject({ firstName: "Prueba", lastName: "TravelPuzzle", hotel: "TravelerHotel" });
    expect(e.idempotencyKey).toBe("tangol-auditoria-TP-AUD-1-A-3");
  });

  it("REQ-11322: la tabla en Markdown lleva una fila por tour/opción/caso y el resumen cuenta OK, ≤2 %, ROJO, errores y sin cotización", () => {
    const filas = [
      filaAuditoria({ tourId: 1, opcion: "A", caso: "1 adulto", fecha: "2026-12-04", sitio: { total: 15, currency: "USD" }, tangol: { outcome: "confirmed", totalRackAmount: 15, currency: "USD", error: null, modoTest: true } }),
      filaAuditoria({ tourId: 1, opcion: "A", caso: "2 adultos", fecha: "2026-12-04", sitio: { total: 30, currency: "USD" }, tangol: { outcome: "confirmed", totalRackAmount: 29.98, currency: "USD", error: null, modoTest: true } }),
      filaAuditoria({ tourId: 2, opcion: "X", caso: "1 adulto", fecha: "2026-12-04", sitio: { total: 50, currency: "USD" }, tangol: { outcome: "confirmed", totalRackAmount: 60, currency: "USD", error: null, modoTest: true } }),
      filaAuditoria({ tourId: 2, opcion: "X", caso: "2 adultos", fecha: "2026-12-04", sitio: { total: 100, currency: "USD" }, tangol: { outcome: "rejected", totalRackAmount: null, currency: null, error: { code: "07", message: "x" }, modoTest: null } }),
      filaAuditoria({ tourId: 3, opcion: "Y", caso: "2 adultos + 1 niño", fecha: "2026-12-04", sitio: null, sinCotizacion: "no-range" }),
    ];
    const tabla = tablaAuditoria(filas);
    expect(tabla.split("\n")[0]).toBe("| Tour | Opción | Caso | Fecha | Sitio USD | Tangol USD | Diferencia | Veredicto | Nota |");
    expect(tabla).toContain("| 1 | A | 2 adultos | 2026-12-04 | 30.00 | 29.98 | -0.02 | [≤2 %] |");
    expect(tabla).toContain("| 2 | X | 1 adulto | 2026-12-04 | 50.00 | 60.00 | +10.00 | [ROJO] |");
    const r = resumenAuditoria(filas, [{ tipo: "sin-dia", tourId: 4, texto: "el tour 4 no tiene días ofrecidos desde 2026-12-01" }]);
    expect(r).toMatchObject({ total: 5, ok: 1, tolerancia: 1, rojo: 1, errores: 1, sinCotizacion: 1, anomalias: 1 });
    expect(r.texto).toContain("ROJO 1");
    expect(r.texto).toContain("sin-dia: el tour 4 no tiene días ofrecidos desde 2026-12-01");
    expect(r.verde).toBe(false);
    expect(resumenAuditoria(filas.slice(0, 2), []).verde).toBe(true);
  });

  it("REQ-11322: sin comparaciones, o con un error de Tangol o una reserva que no fue ModoTest, el resultado nunca es VERDE", () => {
    const ok = filaAuditoria({ tourId: 1, opcion: "A", caso: "1 adulto", fecha: "2026-12-04", sitio: { total: 15, currency: "USD" }, tangol: { outcome: "confirmed", totalRackAmount: 15, currency: "USD", error: null, modoTest: true } });
    expect(resumenAuditoria([], []).verde).toBe(false);
    expect(resumenAuditoria([], []).texto).toContain("ROJO");
    expect(resumenAuditoria([ok], [{ tipo: "error-tangol", tourId: 2, texto: "GetTourRates del tour 2: fetch failed" }]).verde).toBe(false);
    expect(resumenAuditoria([ok], [{ tipo: "no-modotest", tourId: 1, opcion: "A", texto: "no fue ModoTest" }]).verde).toBe(false);
    // Las anomalías informativas (sin serviceId, moneda rara, sin día) no tumban el verde: van listadas para el PO.
    expect(resumenAuditoria([ok], [{ tipo: "sin-serviceId", tourId: 1, opcion: "C", texto: "x" }, { tipo: "sin-dia", tourId: 3, texto: "y" }]).verde).toBe(true);
  });

  it("REQ-11322: la tabla y el resumen nunca llevan secreto, ResellerId, neto ni comisión", () => {
    const filas = [filaAuditoria({ tourId: 1, opcion: "A", caso: "1 adulto", fecha: "2026-12-04", sitio: { total: 15, currency: "USD" }, tangol: { outcome: "confirmed", totalRackAmount: 15, currency: "USD", error: null, modoTest: true } })];
    const texto = tablaAuditoria(filas) + resumenAuditoria(filas, []).texto;
    expect(texto).not.toMatch(/neto|comisi|reseller|secret/i);
  });
});
