import { describe, expect, it } from "vitest";
import { destinatariosReserva, leerConfigReserva, puedeSolicitarPorCorreo } from "./config";

const fila = (extra: Record<string, unknown> = {}) => ({
  id: "destino-colombia", canalReserva: "correo", correoReservas: "Reservas5@destinocolombia.com",
  correoGrupos: '{"desde":21,"correo":"grupos2@destinocolombia.com"}', copiasReservas: "[]", datosObligatorios: '["nombres","documento"]',
  plazoHoras: null, idioma: "es", zonaHoraria: "America/Bogota", reservaModo: "aprobacion", aprobadasPrevias: 1, cobroAuto: 0, ...extra,
});

describe("config de reserva por proveedor (REQ-11253)", () => {
  it("REQ-11253: lee la fila de Proveedor (JSON en texto, 0/1) y la normaliza", () => {
    const c = leerConfigReserva(fila());
    expect(c).toMatchObject({ proveedorId: "destino-colombia", correoReservas: "reservas5@destinocolombia.com", datosObligatorios: ["nombres", "documento"], cobroAuto: false, plazoHoras: null });
  });

  it("REQ-11253: sin config válida no se solicita (sin canal, canal correo sin correo, JSON roto, dato desconocido, modo raro)", () => {
    expect(leerConfigReserva(null)).toBeNull();
    expect(leerConfigReserva(fila({ canalReserva: null }))).toBeNull();
    expect(leerConfigReserva(fila({ correoReservas: null }))).toBeNull();
    expect(leerConfigReserva(fila({ datosObligatorios: "[nombres" }))).toBeNull();
    expect(leerConfigReserva(fila({ datosObligatorios: '["iban"]' }))).toBeNull();
    expect(leerConfigReserva(fila({ reservaModo: "borrador" }))).toBeNull();
    expect(leerConfigReserva(fila({ correoReservas: "no-es-correo" }))).toBeNull();
    expect(puedeSolicitarPorCorreo(null)).toBe(false);
  });

  it("REQ-11253: solo se pide por correo con canal correo y modo encendido; portal o apagado no", () => {
    expect(puedeSolicitarPorCorreo(leerConfigReserva(fila()))).toBe(true);
    expect(puedeSolicitarPorCorreo(leerConfigReserva(fila({ reservaModo: "apagado" })))).toBe(false);
    expect(puedeSolicitarPorCorreo(leerConfigReserva(fila({ canalReserva: "portal", correoReservas: null })))).toBe(false);
    // sin reservaModo en la fila: apagado por omisión
    expect(leerConfigReserva(fila({ reservaModo: undefined }))?.reservaModo).toBe("apagado");
  });

  it("REQ-11253: grupos de 21 o más van al buzón de grupos; las copias del proveedor no repiten al destinatario", () => {
    const c = leerConfigReserva(fila({ copiasReservas: '["grupos2@destinocolombia.com","comercial@destinocolombia.com"]' }))!;
    expect(destinatariosReserva(c, 20)).toEqual({ para: ["reservas5@destinocolombia.com"], cc: ["grupos2@destinocolombia.com", "comercial@destinocolombia.com"] });
    expect(destinatariosReserva(c, 21)).toEqual({ para: ["grupos2@destinocolombia.com"], cc: ["comercial@destinocolombia.com"] });
  });

  it("REQ-11290: lee saludo, contacto y trato; sin saludo queda null (genérico formal) y el trato por omisión es usted", () => {
    expect(leerConfigReserva(fila())).toMatchObject({ saludo: null, contactoReservas: null, trato: "usted" });
    expect(leerConfigReserva(fila({ saludo: "Hola Hernán:", contactoReservas: "Hernán Garriga", trato: "tu" }))).toMatchObject({ saludo: "Hola Hernán:", contactoReservas: "Hernán Garriga", trato: "tu" });
    expect(leerConfigReserva(fila({ trato: "vos" }))).toBeNull();
  });
});
