import { describe, expect, it } from "vitest";
import { COPIAS, FIRMA, FIRMA_EN, REMITENTE } from "@/proveedores/lib/correo";
import { CONFIG_RESERVA_INICIAL } from "./config-inicial";
import { armarSolicitud, folioReserva, horaProveedor, traeDatosDeDinero, type DatosSolicitud } from "./solicitud";
import type { ConfigReserva } from "./config";

const cfg = (id: string, extra: Partial<ConfigReserva> = {}): ConfigReserva => ({
  ...CONFIG_RESERVA_INICIAL.find((c) => c.proveedorId === id)!, reservaModo: "aprobacion", ...extra,
});
const enlaces = { confirmar: "https://travelpuzzle.com.mx/api/reservas-proveedor/AAA.c", rechazar: "https://travelpuzzle.com.mx/api/reservas-proveedor/AAA.r" };
const datos = (extra: Partial<DatosSolicitud> = {}): DatosSolicitud => ({
  ref: "TP-ABC123", viaje: "Beijing clásico 4 días", fecha: "2027-03-10", hora: "09:00", personas: 2, puntoEncuentro: "Hotel Kunlun",
  datos: { nombres: "Ana Pérez, Luis Gómez", pasaporte: "G123, G456", vuelos: "AM98 llega 08:10", dieta: "vegetariana", necesidades: "ninguna",
    habitaciones: "1 doble", regimen: "desayuno", documento: "CC 123", fechas: "10-13 mar" },
  ...extra,
});
const CORTE = "2026-12-12T12:00:00.000Z";

describe("correo de solicitud de reserva (REQ-11255)", () => {
  it("REQ-11255: folio en el asunto, remitente y copias nuestras, firma, plazo en la hora del proveedor y los dos enlaces", () => {
    const s = armarSolicitud({ config: cfg("fantastica-china"), datos: datos(), corteAt: CORTE, enlaces })!;
    expect(s.correo.subject).toBe("[TP-ABC123] Solicitud de reserva · Beijing clásico 4 días");
    expect(s.correo.from).toBe(REMITENTE);
    expect(s.correo.to).toEqual(["operacion03@fantasticachina.com"]);
    expect(s.correo.cc).toEqual(COPIAS);
    expect(s.correo.text).toContain("Les pedimos responder antes del 2026-12-12 20:00 (Asia/Shanghai).");
    expect(s.correo.text).toContain(enlaces.confirmar);
    expect(s.correo.text).toContain(enlaces.rechazar);
    expect(s.correo.text.endsWith(FIRMA)).toBe(true);
    expect(s.correo.idempotencyKey).toBe("reserva-TP-ABC123-fantastica-china");
    expect(s.faltantes).toEqual([]);
  });

  // Un caso por proveedor de correo, con los datos que pide su convenio (plan §5).
  const casos: [string, string[], string[]][] = [
    ["fantastica-china", ["Nombres de los viajeros", "Pasaportes", "Vuelos", "Alimentación especial", "Necesidades especiales"], ["operacion03@fantasticachina.com"]],
    ["exotic-escapes", ["Nombres de los viajeros", "Pasaportes", "Habitaciones", "Régimen de comidas", "Vuelos"], ["spain@exoticescapes.co.in"]],
    ["destino-colombia", ["Nombres de los viajeros", "Documento de identidad", "Fechas"], ["reservas5@destinocolombia.com"]],
    ["inca-world-peru", ["Nombres de los viajeros", "Pasaportes", "Fechas"], ["centralincaworldtravel@gmail.com"]],
    ["jordan-experience", ["Nombres de los viajeros", "Pasaportes", "Vuelos"], ["sales2@jordanexperience.com"]],
    ["turismo-asiatico", ["Nombres de los viajeros", "Pasaportes", "Vuelos"], ["reservas@turismoasiatico.com"]],
  ];
  for (const [id, etiquetas, para] of casos) {
    it(`REQ-11255: ${id} lleva los datos de su convenio y va a su buzón de reservas`, () => {
      const s = armarSolicitud({ config: cfg(id), datos: datos(), corteAt: CORTE, enlaces })!;
      expect(s.correo.to).toEqual(para);
      for (const e of etiquetas) expect(s.correo.text).toContain(`${e}: `);
      expect(s.correo.text).not.toMatch(/\$|MXN|USD|neto|comisi|cuenta|CLABE|IBAN/i);
    });
  }

  it("REQ-11255: Jordan copia a sales4@; Destino Colombia con 21+ personas va a grupos2@", () => {
    expect(armarSolicitud({ config: cfg("jordan-experience"), datos: datos(), corteAt: CORTE, enlaces })!.correo.cc).toEqual([...COPIAS, "sales4@jordanexperience.com"]);
    expect(armarSolicitud({ config: cfg("destino-colombia"), datos: datos({ personas: 22 }), corteAt: CORTE, enlaces })!.correo.to).toEqual(["grupos2@destinocolombia.com"]);
  });

  it("REQ-11255: en inglés si el proveedor es en inglés", () => {
    const s = armarSolicitud({ config: cfg("exotic-escapes", { idioma: "en" }), datos: datos({ ref: "abc9" }), corteAt: CORTE, enlaces })!;
    expect(s.correo.subject).toBe("[TP-ABC9] Booking request · Beijing clásico 4 días");
    expect(s.correo.text).toContain("Please reply before 2026-12-12 17:30 (Asia/Kolkata).");
    expect(s.correo.text).toContain("Travelers' names: Ana Pérez, Luis Gómez");
    expect(s.correo.text.endsWith(FIRMA_EN)).toBe(true);
  });

  it("REQ-11255: un dato del convenio que falta se marca pendiente (no se inventa) y se reporta", () => {
    const s = armarSolicitud({ config: cfg("inca-world-peru"), datos: datos({ datos: { nombres: "Ana" } }), corteAt: CORTE, enlaces })!;
    expect(s.correo.text).toContain("Pasaportes: pendiente: se lo enviamos en cuanto lo tengamos");
    expect(s.faltantes).toEqual(["pasaporte", "fechas"]);
  });

  it("REQ-11255: nunca sale con montos, netos, comisiones o cuentas, ni sin enlaces o sin buzón", () => {
    expect(armarSolicitud({ config: cfg("fantastica-china"), datos: datos({ datos: { nombres: "Ana", dieta: "pagó $12,000 MXN" } }), corteAt: CORTE, enlaces })).toBeNull();
    expect(armarSolicitud({ config: cfg("fantastica-china"), datos: datos({ viaje: "Tour (neto 300 USD)" }), corteAt: CORTE, enlaces })).toBeNull();
    expect(armarSolicitud({ config: cfg("fantastica-china"), datos: datos(), corteAt: CORTE, enlaces: { ...enlaces, rechazar: " " } })).toBeNull();
    expect(armarSolicitud({ config: cfg("extime-travel"), datos: datos(), corteAt: CORTE, enlaces })).toBeNull(); // portal: sin buzón
    expect(traeDatosDeDinero("Comisión del 20 %")).toBe(true);
    expect(traeDatosDeDinero("CLABE 0123")).toBe(true);
    expect(traeDatosDeDinero("Vuelo AM98 llega 08:10, 2 personas")).toBe(false);
  });

  it("REQ-11255: folio y hora del proveedor sin depender del idioma del servidor", () => {
    expect(folioReserva(" tp-x1 ")).toBe("TP-X1");
    expect(horaProveedor("2026-12-12T12:00:00.000Z", "America/Lima")).toBe("2026-12-12 07:00 (America/Lima)");
  });
});
