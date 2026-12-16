import { describe, it, expect } from "vitest";
import { coincideConfirmacion, enmascararDetalles, etiquetaConsulta, variantesConsulta } from "./consulta-reserva";
import { estadoReservaTangol, parseBookingDetails, TANGOL_ESTADOS_RESERVA } from "./booking";

describe("REQ-11453: orden de consulta de GetBookingDetails (INC-036, reincidencia)", () => {
  it("REQ-11453: con OX → primero solo OX, luego OX + referencia, luego solo referencia", () => {
    expect(variantesConsulta("SOL-20261212-106D", "OX2528")).toEqual([
      { bookingConfirmation: "OX2528" },
      { bookingReference: "SOL-20261212-106D", bookingConfirmation: "OX2528" },
      { bookingReference: "SOL-20261212-106D" },
    ]);
    expect(variantesConsulta("SOL-1", null)).toEqual([{ bookingReference: "SOL-1" }]);
    expect(variantesConsulta(null, " OX1 ")).toEqual([{ bookingConfirmation: "OX1" }]);
    expect(variantesConsulta(null, null)).toEqual([]);
    expect(variantesConsulta("SOL-1", "OX1").map(etiquetaConsulta)).toEqual(["solo OX", "OX + referencia", "solo referencia"]);
  });
  it("REQ-11453: una respuesta con OTRA confirmación no cuenta como la reserva consultada", () => {
    expect(coincideConfirmacion({ bookingConfirmation: "OX2528" }, "OX2528")).toBe(true);
    expect(coincideConfirmacion({ bookingConfirmation: null }, "OX2528")).toBe(true);
    expect(coincideConfirmacion({ bookingConfirmation: "OX9999" }, "OX2528")).toBe(false);
    expect(coincideConfirmacion({ bookingConfirmation: "OX9999" }, null)).toBe(true);
  });
});

describe("REQ-11453: estados de reserva de Tangol (tabla documentada: BookingStatus CANCELED=0, CONFIRMED=1)", () => {
  it("REQ-11453: reconoce los valores documentados sin importar mayúsculas, espacios o tipo número", () => {
    expect(TANGOL_ESTADOS_RESERVA.canceled).toEqual(expect.arrayContaining(["CANCELED", "0"]));
    for (const s of ["CANCELED", "Canceled", " cancelled ", 0, "0"]) expect(estadoReservaTangol(s)).toBe("canceled");
    for (const s of ["CONFIRMED", "Confirmed", 1, "1"]) expect(estadoReservaTangol(s)).toBe("confirmed");
    for (const s of ["", null, undefined, "PENDING", 7]) expect(estadoReservaTangol(s)).toBe("unknown");
  });
  it("REQ-11453: el estado se lee aunque otro campo no valide, y se guarda el Status crudo y el error de Tangol", () => {
    // Antes: un Total como texto tumbaba todo el esquema → «unknown» aunque Status dijera CANCELED.
    const r = parseBookingDetails({ Status: "CANCELED", BookingConfirmation: "OX2528", Total: "308.00", TravelDate: "2026-12-15T00:00:00" });
    expect(r).toMatchObject({ status: "canceled", bookingConfirmation: "OX2528", statusCrudo: "CANCELED" });
    expect(parseBookingDetails({ Status: "Anulada" })).toMatchObject({ status: "unknown", statusCrudo: "Anulada" });
    expect(parseBookingDetails({ reqStatus: { Status: 1, InfoError: { ErrorCode: "E1", ErrorMessage: "Reserva no encontrada" } } })).toMatchObject({ status: "unknown", statusCrudo: null, errorTangol: "E1 Reserva no encontrada" });
    expect(parseBookingDetails([{ Status: "CANCELED", BookingConfirmation: "OX2528" }]).status).toBe("canceled");
    expect(parseBookingDetails([{ Status: "CANCELED" }, { Status: "CONFIRMED" }]).status).toBe("unknown");
  });
});

describe("REQ-11452: respuesta cruda de GetBookingDetails para el diagnóstico, sin datos personales", () => {
  it("REQ-11452: deja Status, referencias, fechas y errores; oculta nombre, correo, teléfono, documento y viajeros", () => {
    const crudo = {
      Status: "CANCELED", BookingReference: "SOL-1", BookingConfirmation: "OX2528", ExternalReference: "SOL-1", TravelDate: "2026-12-15", PaxName: "Ana Pérez",
      ContactEmail: "ana@example.com", ContactPhone: "+5491100000000", Comments: "hotel Alvear", TotalNettAmount: 100,
      ListTravellers: [{ FirstName: "Ana", LastName: "Pérez", DocNumber: "123", Email: "ana@example.com", BirthDate: "1990-01-01" }],
      ListTourBooking: [{ TourId: 48042, Status: "CANCELED", PickUpLocation: "Hotel X", reqStatus: { Status: 0 } }],
      reqStatus: { Status: 0, InfoError: { ErrorMessage: "escribir a ana@example.com" } },
    };
    const m = enmascararDetalles(crudo) as Record<string, unknown>;
    const txt = JSON.stringify(m);
    expect(m).toMatchObject({ Status: "CANCELED", BookingReference: "SOL-1", BookingConfirmation: "OX2528", TravelDate: "2026-12-15" });
    for (const p of ["Ana", "Pérez", "ana@example.com", "+5491100000000", "123", "1990-01-01", "Alvear", "Hotel X", "100"]) expect(txt).not.toContain(p);
    expect(txt).toContain("[oculto]");
    expect((m.ListTourBooking as Array<Record<string, unknown>>)[0]).toMatchObject({ TourId: 48042, Status: "CANCELED" });
    expect(enmascararDetalles(null)).toBeNull();
    expect(enmascararDetalles("texto con ana@example.com")).toBe("texto con [correo]");
  });
});

describe("REQ-11452: informe del modo «solo consultar»", () => {
  it("REQ-11452: las tres variantes; cada bloque dice la consulta, la respuesta enmascarada y lo que interpreta el sitio", async () => {
    const { bloqueDiagnostico, variantesDiagnostico } = await import("./consulta-reserva");
    expect(variantesDiagnostico("SOL-1", "OX1")).toHaveLength(3);
    const crudo = { Status: "Cancelada", BookingConfirmation: "OX1", ContactEmail: "ana@example.com" };
    const b = bloqueDiagnostico({ bookingConfirmation: "OX1" }, { crudo, interpretado: parseBookingDetails(crudo) });
    expect(b).toContain("solo OX");
    expect(b).toContain('"Status": "Cancelada"');
    expect(b).toContain("status=unknown");
    expect(b).toContain('Status crudo="Cancelada"');
    expect(b).not.toContain("ana@example.com");
    expect(bloqueDiagnostico({ bookingReference: "SOL-1" }, { error: "Pasarela respondió 404 a ana@example.com" })).toMatch(/solo referencia[\s\S]*404 a \[correo\]/);
  });
});
