import { describe, expect, it } from "vitest";
import { COPIAS, FIRMA, FIRMA_EN, REMITENTE } from "@/proveedores/lib/correo";
import { firmaSeguimiento } from "@/proveedores/lib/metodo-seguimiento";
import { CONFIG_RESERVA_INICIAL } from "./config-inicial";
import { armarSolicitud, bloqueosSolicitud, folioReserva, horaProveedor, saludoDe, SALUDO_GENERICO, traeDatosDeDinero, type DatosSolicitud } from "./solicitud";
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
    expect(s.correo.cc).toEqual([...COPIAS, "zhoufan@fantasticachina.com", "beibei@fantasticachina.com"]); // REQ-11290: cc del hilo
    expect(s.correo.text).toContain("Les pedimos responder antes del 2026-12-12 20:00 (Asia/Shanghai).");
    expect(s.correo.text).toContain(enlaces.confirmar);
    expect(s.correo.text).toContain(enlaces.rechazar);
    expect(s.correo.text.endsWith(firmaSeguimiento("fantastica-china", "es"))).toBe(true); // REQ-11290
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
    expect(s.correo.text.endsWith(firmaSeguimiento("exotic-escapes", "en"))).toBe(true); // REQ-11290: firma de Adri
    expect(s.correo.text).not.toMatch(/deadline/i);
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
    expect(traeDatosDeDinero("Comisión del 7 %")).toBe(true);
    expect(traeDatosDeDinero("CLABE 0123")).toBe(true);
    expect(traeDatosDeDinero("Vuelo AM98 llega 08:10, 2 personas")).toBe(false);
  });

  it("REQ-11255: folio y hora del proveedor sin depender del idioma del servidor", () => {
    expect(folioReserva(" tp-x1 ")).toBe("TP-X1");
    expect(horaProveedor("2026-12-12T12:00:00.000Z", "America/Lima")).toBe("2026-12-12 07:00 (America/Lima)");
  });
});

describe("la solicitud sale como Adri escribe a cada proveedor (REQ-11290)", () => {
  it("REQ-11290: saludo exacto del método por proveedor; sin análisis, el genérico formal de su idioma", () => {
    const saludo = (id: string) => armarSolicitud({ config: cfg(id), datos: datos(), corteAt: CORTE, enlaces })!.correo.text.split("\n")[0];
    expect(saludo("fantastica-china")).toBe("Estimado Zhou Fan, estimada Beibei:");
    expect(saludo("exotic-escapes")).toBe("Estimada Priya:");
    expect(saludo("destino-colombia")).toBe("Estimado equipo de reservas:");
    expect(saludo("jordan-experience")).toBe("Estimado equipo de reservas:");
    expect(saludoDe({ saludo: null, idioma: "en", trato: "usted" })).toBe(SALUDO_GENERICO.en.usted);
  });

  it("REQ-11470: la firma es la de Mila Sinclair-Moorhead para todo proveedor (REEMPLAZA la firma de Adri o Claudia de REQ-11290)", () => {
    const texto = (id: string) => armarSolicitud({ config: cfg(id), datos: datos(), corteAt: CORTE, enlaces })!.correo.text;
    for (const id of ["exotic-escapes", "destino-colombia"]) {
      expect(texto(id)).toContain("Mila Sinclair-Moorhead\nComercial, equipo de Travel Puzzle");
      expect(texto(id)).toContain("Travel Puzzle es parte de GRUPO VARROD · SABERHOY ESPODER");
      expect(texto(id)).not.toMatch(/^(Adrián Rodvar|Claudia Rodríguez)$/m);
      expect(texto(id).endsWith(FIRMA) || texto(id).endsWith(FIRMA_EN)).toBe(true);
    }
  });

  it("REQ-11290: de tú cuando el proveedor se tutea («Hola Hernán:»)", () => {
    const s = armarSolicitud({ config: cfg("destino-colombia", { saludo: "Hola Hernán:", trato: "tu" }), datos: datos({ datos: { nombres: "Ana" } }), corteAt: CORTE, enlaces })!;
    expect(s.correo.text.startsWith("Hola Hernán:\n\nTe pedimos confirmar disponibilidad")).toBe(true);
    expect(s.correo.text).toContain("Te pedimos responder antes del");
    expect(s.correo.text).toContain("te lo enviamos en cuanto lo tengamos");
    expect(s.correo.text).not.toMatch(/\bLes\b|respondan/);
  });

  it("REQ-11290: no sale si revisarSeguimiento marca nuestro texto (abogado, fecha límite, versión final)", () => {
    expect(armarSolicitud({ config: cfg("fantastica-china"), datos: datos({ viaje: "Tour revisado por el abogado" }), corteAt: CORTE, enlaces })).toBeNull();
    expect(armarSolicitud({ config: cfg("fantastica-china", { saludo: "Estimado Zhou Fan (fecha límite hoy):" }), datos: datos(), corteAt: CORTE, enlaces })).toBeNull();
    expect(armarSolicitud({ config: cfg("exotic-escapes", { idioma: "en" }), datos: datos({ viaje: "Final version tour" }), corteAt: CORTE, enlaces })).toBeNull();
  });

  it("REQ-11290: los números del viajero (pasaporte, cédula, teléfono) y los enlaces no bloquean; un monto sí", () => {
    const d = datos({ datos: { nombres: "Ana", pasaporte: "123456789", documento: "1020304050", vuelos: "AM98", fechas: "10-13 mar", contacto: "5512345678" } });
    expect(armarSolicitud({ config: cfg("destino-colombia"), datos: d, corteAt: CORTE, enlaces: { confirmar: `${enlaces.confirmar}12345678`, rechazar: enlaces.rechazar } })).not.toBeNull();
    expect(armarSolicitud({ config: cfg("destino-colombia"), datos: datos({ ref: "TP-SOL-20261211-ABCD" }), corteAt: CORTE, enlaces })).not.toBeNull(); // folio con fecha
    expect(bloqueosSolicitud("Cuenta 123456789", [])).not.toEqual([]);
    expect(bloqueosSolicitud("Pasaporte 123456789", ["123456789"])).toEqual([]);
    expect(armarSolicitud({ config: cfg("destino-colombia"), datos: datos({ datos: { nombres: "Ana", documento: "pagó 300 USD" } }), corteAt: CORTE, enlaces })).toBeNull();
  });
});

describe("Gran Lujo: nada no reembolsable sin nuestro sí", () => {
  it("REQ-12423: la frase sale solo cuando se pide", () => {
    const con = armarSolicitud({ config: cfg("fantastica-china"), datos: { ...datos(), pide: { cancelacion: true, sinCompras: true } }, corteAt: CORTE, enlaces })!;
    expect(JSON.stringify(con)).toContain("no reembolsable sin nuestro sí por escrito");
    const sin = armarSolicitud({ config: cfg("fantastica-china"), datos: { ...datos(), pide: { cancelacion: true } }, corteAt: CORTE, enlaces })!;
    expect(JSON.stringify(sin)).not.toContain("sin nuestro sí por escrito");
  });
});
