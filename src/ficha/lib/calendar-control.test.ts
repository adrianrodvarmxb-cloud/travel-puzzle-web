// REQ-10925: el calendario en vivo de FREETOUR como control del panel, solo para FREETOUR con reserva por calendario.
import { describe, expect, it } from "vitest";
import { freetourCalendarSource } from "./calendar-control";

const ft = { provider: "freetour", id: "cl123", externalRef: "30042", booking: { mode: "calendar" as const, chargedBy: "none" as const, leadHours: null } };

describe("REQ-10925: fuente del calendario en vivo del panel", () => {
  it("REQ-10925: un free tour con reserva por calendario e id numérico del proveedor lleva calendario (id de la fila y externalId)", () => {
    expect(freetourCalendarSource(ft)).toEqual({ tourId: "cl123", sourceId: 30042 });
  });
  it("REQ-10925: Tangol y otros proveedores nunca lo llevan, aunque reserven por calendario (INC-020)", () => {
    expect(freetourCalendarSource({ ...ft, provider: "tangol" })).toBeNull();
    expect(freetourCalendarSource({ ...ft, provider: "bigbus" })).toBeNull();
  });
  it("REQ-10925: sin modo calendario, sin id de fila o con una referencia que no es numérica, null (el panel cae al asesor)", () => {
    expect(freetourCalendarSource({ ...ft, booking: { ...ft.booking, mode: "advisor" } })).toBeNull();
    expect(freetourCalendarSource({ ...ft, id: "" })).toBeNull();
    expect(freetourCalendarSource({ ...ft, externalRef: "abc" })).toBeNull();
    expect(freetourCalendarSource({ ...ft, externalRef: "0" })).toBeNull();
  });
});
