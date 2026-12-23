import { describe, expect, it } from "vitest";
import { eventIsFull, waitlistMessage, encabezadoReserva } from "./messages";

describe("REQ-11408: textos de «Avísame si se libera»", () => {
  it("REQ-11408: al anotarse promete solo los canales que hay y las 2 horas", () => {
    expect(waitlistMessage(201, { status: "created" }, false).text).toContain("por correo, en orden");
    expect(waitlistMessage(201, { status: "created" }, false).text).not.toContain("WhatsApp");
    expect(waitlistMessage(201, { status: "created" }, true).text).toContain("por correo y por WhatsApp");
    expect(waitlistMessage(201, { status: "created" }, true).text).toContain("2 horas");
  });
  it("REQ-11408: duplicado, lugar recién liberado, fecha pasada y errores", () => {
    expect(waitlistMessage(200, { status: "duplicate" }, false).tone).toBe("info");
    expect(waitlistMessage(409, { error: "has_seats" }, false).text).toContain("Recarga");
    expect(waitlistMessage(409, { error: "closed" }, false).tone).toBe("error");
    expect(waitlistMessage(400, { error: "whatsapp" }, true).text).toContain("WhatsApp");
    expect(waitlistMessage(503, null, false).tone).toBe("error");
  });
  it("REQ-11408: el evento está lleno si no está disponible o no quedan lugares de adulto", () => {
    expect(eventIsFull({ isAvailable: true, availableAdultPlaces: 0 })).toBe(true);
    expect(eventIsFull({ isAvailable: false, availableAdultPlaces: 9 })).toBe(true);
    expect(eventIsFull({ isAvailable: true, availableAdultPlaces: 2 })).toBe(false);
    expect(eventIsFull(undefined)).toBe(false);
  });
});

describe("REQ-12297: con la fecha llena el encabezado no invita a reservar", () => {
  it("REQ-12297: llena dice que está llena; con lugar, como hoy", () => {
    const llena = encabezadoReserva(true, true);
    expect(llena).toEqual({ status: "Fecha llena", title: "Avísame si se libera", subtitle: "Déjanos tus datos y te avisamos por orden de llegada." });
    expect(encabezadoReserva(false, true)).toMatchObject({ status: "Estás por reservar", title: "Aparta tu lugar" });
    expect(encabezadoReserva(false, false).status).toBe("Reservas en línea muy pronto");
  });
});
