import { describe, it, expect } from "vitest";
import { bookingIdentity, isBookingLoginRequired, safeReturnTo } from "./booking-identity";

describe("REQ-11075: cuenta obligatoria para reservar en línea (correo verificado)", () => {
  it("REQ-11075: con la regla encendida, sin sesión no se reserva", () => {
    expect(bookingIdentity({ required: true, sessionEmail: null, bodyEmail: "a@b.com" })).toEqual({ ok: false, reason: "login_required" });
  });
  it("REQ-11075: con sesión, el correo de la reserva es el de la sesión aunque el formulario mande otro", () => {
    expect(bookingIdentity({ required: true, sessionEmail: "Ana@Correo.com ", bodyEmail: "otro@x.com" })).toEqual({ ok: true, email: "ana@correo.com" });
  });
  it("REQ-11075: con la regla apagada se usa la sesión si hay, o el correo del formulario", () => {
    expect(bookingIdentity({ required: false, sessionEmail: null, bodyEmail: "a@b.com" })).toEqual({ ok: true, email: "a@b.com" });
    expect(bookingIdentity({ required: false, sessionEmail: "s@b.com", bodyEmail: "a@b.com" })).toEqual({ ok: true, email: "s@b.com" });
  });
  it("REQ-11075: la regla se enciende con BOOKING_LOGIN_REQUIRED=\"true\"", () => {
    expect(isBookingLoginRequired({ BOOKING_LOGIN_REQUIRED: "true" })).toBe(true);
    expect(isBookingLoginRequired({ BOOKING_LOGIN_REQUIRED: "false" })).toBe(false);
    expect(isBookingLoginRequired({})).toBe(false);
  });
  it("REQ-11075: al volver de entrar solo se acepta una ruta del mismo sitio (sin redirección abierta)", () => {
    expect(safeReturnTo("/events/123?fecha=2026-12-10")).toBe("/events/123?fecha=2026-12-10");
    expect(safeReturnTo("/en/destinos/ar/el-calafate/x")).toBe("/en/destinos/ar/el-calafate/x");
    for (const malo of ["//evil.com", "https://evil.com", "/\\evil.com", "javascript:alert(1)", "evil", "", null, undefined, "/" + "a".repeat(600)])
      expect(safeReturnTo(malo as string)).toBe("/mi-cuenta/reservas");
  });
});

describe("REQ-11277: sin redirección abierta por caracteres que el navegador descarta", () => {
  it("REQ-11277: rechaza tabulador, salto de línea y otros caracteres de control que convierten la ruta en //otro-sitio", () => {
    for (const malo of ["/\t/evil.com", "/\n/evil.com", "/\r/evil.com", "/\t\t/evil.com", "/\u0000/evil.com", "/ /evil.com", "/\u007f/evil.com", "/%09/evil.com".replace("%09", "\t")])
      expect(safeReturnTo(malo)).toBe("/mi-cuenta/reservas");
  });
  it("REQ-11277: el resultado siempre se queda en el mismo sitio al resolverlo como lo hace el navegador", () => {
    const base = "https://travelpuzzle.com.mx";
    const casos = ["/\t/evil.com", "/\n\n/evil.com", "/mi-cuenta/reservas", "/events/1?x=%2F%2Fevil.com", "/destinos/mx/cdmx#a"];
    for (const c of casos) expect(new URL(safeReturnTo(c), base).origin).toBe(base);
  });
  it("REQ-11277: las rutas buenas siguen igual (con query codificada)", () => {
    expect(safeReturnTo("/reservar/x?fecha=2026-12-10&opcion=A")).toBe("/reservar/x?fecha=2026-12-10&opcion=A");
    expect(safeReturnTo("/events/1?x=%2F%2Fevil.com")).toBe("/events/1?x=%2F%2Fevil.com");
  });
});

describe("REQ-11075: entrada desde un paso de reserva", () => {
  it("REQ-11075: arma la URL de entrar con la ruta de regreso", async () => {
    const { loginUrlFor } = await import("./booking-identity");
    expect(loginUrlFor("/reservar/x?fecha=2026-12-10&opcion=A")).toBe("/mi-cuenta/entrar?volver=%2Freservar%2Fx%3Ffecha%3D2026-12-10%26opcion%3DA");
    expect(loginUrlFor("//evil.com")).toBe("/mi-cuenta/entrar");
  });
});
