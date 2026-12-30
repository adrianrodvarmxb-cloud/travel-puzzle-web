import { describe, expect, it } from "vitest";
import { hasLink } from "@/booking/lib/provider-message";
import { conversacionPermitida, enVentana, mensajesNuevos, paraViajero, pidePago, respuestaSinCita, correoDelGuia } from "./conversacion";

const ref = "6782-20261104175548-748";
const msg = (id: number, isOwn = 0, message = "Hola") => ({ id, isOwn, userName: "Guía", message, createdAt: id });

describe("REQ-12275: avisos del guía", () => {
  it("REQ-12448: abierta a cualquier reserva; con el candado de prueba, solo el tour 6782", () => {
    expect(conversacionPermitida(ref)).toBe(true);
    expect(conversacionPermitida("14346-20261104175548-748")).toBe(true);
    expect(conversacionPermitida("14346-20261104175548-748", true)).toBe(false);
    expect(conversacionPermitida(ref, true)).toBe(true);
    expect(conversacionPermitida("14346-20261104175548-748", false)).toBe(true);
    expect(conversacionPermitida("TP-AB12", false)).toBe(false);
  });
  it("REQ-12275: ventana de 24 h antes a 6 h después del fin", () => {
    const b = { eventUtcDate: "2026-12-24 10:00:00" };
    const at = (s: string) => enVentana(b, "2:00", new Date(s));
    expect([at("2026-12-23T09:59:00Z"), at("2026-12-23T10:00:00Z"), at("2026-12-24T18:00:00Z"), at("2026-12-24T18:01:00Z")]).toEqual([false, true, true, false]);
    expect(enVentana({ eventUtcDate: null }, null, new Date())).toBe(false);
  });
  it("REQ-12275: solo lo del guía y lo no entregado, en orden", () => {
    const r = mensajesNuevos([msg(3), msg(1), msg(2, 1)], new Set([`${ref}|msg:1`]), ref);
    expect(r.map((m) => m.id)).toEqual([3]);
  });
  it("REQ-12275: el número del guía pasa; la marca y sus enlaces no; un pedido de cuenta se detiene", () => {
    expect(paraViajero("FreeTour: soy Ana, +34 600 111 222 https://www.freetour.com/x")).toBe("Travel Puzzle: soy Ana, +34 600 111 222");
    expect(pidePago("Haz una transferencia a mi CLABE")).toBe(true);
    expect(pidePago("Es un free tour, al final paga lo que quieras")).toBe(false);
  });
});

describe("REQ-12275: correo de respaldo", () => {
  it("REQ-12275: lleva la reserva, el mensaje y cómo contestar", () => {
    const c = correoDelGuia({ ref, nombre: "Ana", texto: "Llego en 5" });
    expect(c.subject).toContain(ref);
    expect(c.text).toContain("Llego en 5");
    expect(c.text).toContain("responde este correo");
  });
});

describe("REQ-12277: respuesta al correo", () => {
  it("REQ-12277: quita la cita, la firma y los enlaces", () => {
    expect(respuestaSinCita("Voy 10 min tarde\nhttps://x.com\n\nOn Wed, Travel Puzzle wrote:\n> hola")).toBe("Voy 10 min tarde");
    expect(respuestaSinCita("Llego ya\n-- \nAna Ruiz")).toBe("Llego ya");
    expect(respuestaSinCita("> solo cita")).toBe("");
  });
  it("REQ-12277: corta el encabezado de la cita aunque Gmail lo parta en dos líneas", () => {
    expect(respuestaSinCita("Voy tarde\n\nEl mié, 23 dic a las 10:00, Travel Puzzle <\ncomercial@travelpuzzle.com.mx> escribió:")).toBe("Voy tarde");
  });
  it("REQ-12276: lo que sale nunca tiene algo que la pasarela rechace como enlace", () => {
    const t = respuestaSinCita("Ya voy.de camino, mi correo es ana@hotmail.fr");
    expect(hasLink(t)).toBe(false);
    expect(t).toContain("camino");
  });
});
