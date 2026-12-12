import { describe, expect, it } from "vitest";
import { destinatariosReserva, leerConfigReserva, motivoConfigInvalida, puedeSolicitarPorCorreo } from "./config";

// REQ-11303: toda fila lleva la fuente que la respalda (correo acordado de Destino Colombia del 5 nov 2026).
const FUENTE = { tipo: "correo_acordado", referencia: "correo de Paulina López (comercial@destinocolombia.com) del 5 nov 2026, punto 4", fecha: "2026-11-05",
  canal: "correo", correos: ["reservas5@destinocolombia.com", "grupos2@destinocolombia.com"] };
const fila = (extra: Record<string, unknown> = {}) => ({
  fuenteReserva: JSON.stringify(FUENTE),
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

  it("REQ-11303: sin fuente, con borrador o con JSON de fuente roto, la config es inválida y no se solicita", () => {
    expect(leerConfigReserva(fila({ fuenteReserva: null }))).toBeNull();
    expect(leerConfigReserva(fila({ fuenteReserva: "{roto" }))).toBeNull();
    expect(leerConfigReserva(fila({ fuenteReserva: JSON.stringify({ ...FUENTE, tipo: "borrador" }) }))).toBeNull();
    expect(leerConfigReserva(fila({ fuenteReserva: JSON.stringify({ ...FUENTE, tipo: "rumor" }) }))).toBeNull();
    expect(leerConfigReserva(fila({ fuenteReserva: JSON.stringify({ ...FUENTE, referencia: "" }) }))).toBeNull();
    for (const tipo of ["convenio_firmado", "correo_acordado", "terminos"]) {
      expect(leerConfigReserva(fila({ fuenteReserva: JSON.stringify({ ...FUENTE, tipo }) })), tipo).not.toBeNull();
    }
  });

  it("REQ-11303: canal o buzón distintos a los que autoriza la fuente → inválida", () => {
    expect(leerConfigReserva(fila({ fuenteReserva: JSON.stringify({ ...FUENTE, canal: "portal" }) }))).toBeNull();
    expect(leerConfigReserva(fila({ correoReservas: "ventas@destinocolombia.com" }))).toBeNull();
    expect(leerConfigReserva(fila({ correoGrupos: '{"desde":21,"correo":"otro@destinocolombia.com"}' }))).toBeNull();
    expect(leerConfigReserva(fila({ fuenteReserva: JSON.stringify({ ...FUENTE, sinFuente: ["correoReservas"] }) }))).toBeNull();
    // un campo que no es de canal sin fuente no invalida (se le pregunta al proveedor)
    expect(leerConfigReserva(fila({ fuenteReserva: JSON.stringify({ ...FUENTE, sinFuente: ["copiasReservas"] }) }))).not.toBeNull();
    const c = leerConfigReserva(fila())!;
    expect(motivoConfigInvalida({ ...c, fuente: null })).toMatch(/sin fuente/);
    expect(motivoConfigInvalida({ ...c, canalReserva: "api" })).toMatch(/distinto/);
    expect(puedeSolicitarPorCorreo({ ...c, fuente: null })).toBe(false);
  });

  it("REQ-11303: lee los términos de la fuente (cancelación, cambios y pago) y rechaza un JSON incompleto", () => {
    const terminos = { cancelacion: "100 % con menos de 48 h", cambios: "facturadas no cambian de tarifa", pago: "prepago total" };
    expect(leerConfigReserva(fila({ terminosReserva: JSON.stringify(terminos) }))?.terminos).toEqual(terminos);
    expect(leerConfigReserva(fila())?.terminos).toBeNull();
    expect(leerConfigReserva(fila({ terminosReserva: '{"cancelacion":"x"}' }))).toBeNull();
  });
});
