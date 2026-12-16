import { describe, expect, it } from "vitest";
import { CONFIG_RESERVA_INICIAL } from "./config-inicial";
import { armarSolicitud } from "./solicitud";
import { datosDeViaje, edadesDe, limpiarComentarios, type ViajeSolicitado } from "./viaje";

const cfg = (id: string) => ({ ...CONFIG_RESERVA_INICIAL.find((c) => c.proveedorId === id)!, reservaModo: "aprobacion" as const });
const enlaces = { confirmar: "https://travelpuzzle.com.mx/api/reservas-proveedor/AAA.c", rechazar: "https://travelpuzzle.com.mx/api/reservas-proveedor/AAA.r" };
const v: ViajeSolicitado = { ref: "SOL-20261212-ABCD", tripTitle: "Beijing clásico 4 días", optionName: "Superior", date: "2027-03-10", endDate: null, time: "09:00",
  adults: 2, children: 2, infants: 1, childAges: "[7,12]", firstName: "Ana", lastName: "Pérez", hotel: "",
  comments: "Somos vegetarianos. Mi correo es ana@correo.com y mi cel +52 55 1234 5678. Llegamos el 2027-03-09." };

describe("REQ-11370: la solicitud al proveedor lleva el desglose, la opción y los comentarios limpios", () => {
  it("REQ-11370: adultos, menores con edades, infantes y opción en el correo", () => {
    const s = armarSolicitud({ config: cfg("fantastica-china"), datos: datosDeViaje(v), corteAt: "2026-12-13T12:00:00.000Z", enlaces })!;
    expect(s.correo.text).toContain("Personas: 5");
    expect(s.correo.text).toContain("Adultos: 2");
    expect(s.correo.text).toContain("Menores: 2 (edades: 7, 12)");
    expect(s.correo.text).toContain("Infantes: 1");
    expect(s.correo.text).toContain("Opción: Superior");
  });
  it("REQ-11370: los comentarios llegan sin correo ni teléfono del cliente; la fecha se queda", () => {
    const s = armarSolicitud({ config: cfg("inca-world-peru"), datos: datosDeViaje(v), corteAt: "2026-12-13T12:00:00.000Z", enlaces })!;
    expect(s.correo.text).toContain("Comentarios del viajero: Somos vegetarianos. Mi correo es [correo omitido] y mi cel [teléfono omitido]. Llegamos el 2027-03-09.");
    expect(s.correo.text).not.toContain("ana@correo.com");
    expect(s.correo.text).not.toContain("1234 5678");
    expect(s.comentariosOmitidos).toBe(false);
  });
  it("REQ-11370: comentarios con montos no salen (bloqueosSolicitud / dinero) y la solicitud sí", () => {
    const s = armarSolicitud({ config: cfg("inca-world-peru"), datos: datosDeViaje({ ...v, comments: "Nos dijeron que cuesta $500 USD menos" }), corteAt: "2026-12-13T12:00:00.000Z", enlaces })!;
    expect(s).not.toBeNull();
    expect(s.correo.text).not.toContain("Comentarios del viajero");
    expect(s.comentariosOmitidos).toBe(true);
  });
  it("REQ-11370: en inglés y sin menores ni comentarios, solo los adultos", () => {
    const s = armarSolicitud({ config: { ...cfg("jordan-experience"), idioma: "en" }, datos: datosDeViaje({ ...v, children: 0, infants: 0, childAges: [], comments: "" }), corteAt: "2026-12-13T12:00:00.000Z", enlaces })!;
    expect(s.correo.text).toContain("Adults: 2");
    expect(s.correo.text).not.toContain("Children:");
    expect(s.correo.text).not.toContain("Traveler's comments");
  });
  it("REQ-11370: edades de D1 (JSON) o arreglo; limpiar vacío da null", () => {
    expect(edadesDe("[3, 9, 20]")).toEqual([3, 9]);
    expect(edadesDe([4])).toEqual([4]);
    expect(edadesDe("x")).toEqual([]);
    expect(limpiarComentarios("   ")).toBeNull();
  });
});
