import { describe, expect, it } from "vitest";
import { DIRECTORIO_APROBADO } from "@/proveedores/lib/directorio";
import { leerConfigReserva, motivoConfigInvalida, puedeSolicitarPorCorreo } from "./config";
import { CONFIG_RESERVA_INICIAL, emergenciaDe, sqlConfigInicial } from "./config-inicial";

const porId = (id: string) => CONFIG_RESERVA_INICIAL.find((c) => c.proveedorId === id)!;

describe("config inicial de reserva por proveedor (REQ-11260)", () => {
  it("REQ-11260: cada proveedor existe en el directorio y comparte su zona horaria", () => {
    for (const c of CONFIG_RESERVA_INICIAL) {
      const p = DIRECTORIO_APROBADO.find((d) => d.id === c.proveedorId);
      expect(p, c.proveedorId).toBeDefined();
      expect(c.zonaHoraria, c.proveedorId).toBe(p!.zonaHoraria);
      expect(c.idioma, `${c.proveedorId} (REQ-11290: el idioma es el de su ficha)`).toBe(p!.idioma);
    }
  });

  it("REQ-11260: todos nacen apagados, sin cobro automático y sin aprobaciones previas", () => {
    expect(CONFIG_RESERVA_INICIAL).toHaveLength(8);
    for (const c of CONFIG_RESERVA_INICIAL) expect([c.reservaModo, c.cobroAuto, c.aprobadasPrevias]).toEqual(["apagado", false, 0]);
  });

  it("REQ-11330: Extime y Big Bus reservan por API (TourCMS y Ventrata OCTO), no por portal ni correo: fuera del flujo de solicitud", () => {
    for (const id of ["extime-travel", "big-bus-tours"]) {
      expect(porId(id)).toMatchObject({ canalReserva: "api", correoReservas: null });
      expect(porId(id).fuente?.canal).toBe("api");
      expect(puedeSolicitarPorCorreo({ ...porId(id), reservaModo: "directo" })).toBe(false);
    }
  });

  it("REQ-11260: buzones de reservas de cada convenio; Tangol fuera (gate E)", () => {
    expect(porId("fantastica-china").correoReservas).toBe("operacion03@fantasticachina.com");
    expect(porId("exotic-escapes")).toMatchObject({ correoReservas: "spain@exoticescapes.co.in", plazoHoras: 48 });
    expect(porId("destino-colombia")).toMatchObject({ correoReservas: "reservas5@destinocolombia.com", correoGrupos: { desde: 21, correo: "grupos2@destinocolombia.com" } });
    expect(porId("inca-world-peru").correoReservas).toBe("centralincaworldtravel@gmail.com");
    expect(porId("jordan-experience")).toMatchObject({ correoReservas: "sales2@jordanexperience.com", copiasReservas: ["sales4@jordanexperience.com"] });
    expect(porId("turismo-asiatico").correoReservas).toBe("reservas@turismoasiatico.com");
    expect(porId("extime-travel")).toMatchObject({ correoReservas: null });
    expect(porId("big-bus-tours")).toMatchObject({ correoReservas: null });
    expect(CONFIG_RESERVA_INICIAL.find((c) => c.proveedorId === "tangol")).toBeUndefined();
    // REQ-11664: el v6 no pacta plazo → 24 h explícitas (gate A del PO, 11-12-2026)
    expect(porId("fantastica-china").plazoHoras).toBe(24);
  });

  it("REQ-11260: el SQL solo actualiza la config por id y nunca enciende nada", () => {
    const sql = sqlConfigInicial(CONFIG_RESERVA_INICIAL, "2026-12-11T00:00:00.000Z");
    expect(sql.split("\n")).toHaveLength(8);
    expect(sql).not.toMatch(/INSERT|DELETE|reservaModo|cobroAuto|aprobadasPrevias/);
    expect(sql).toContain(`"correoGrupos"='{"desde":21,"correo":"grupos2@destinocolombia.com"}'`);
    expect(sql).not.toMatch(/neto|comisi|clabe|iban|cuenta/i);
  });

  it("REQ-11290: saludo, contacto, trato y copias del método de Adri; sin análisis, genérico formal de usted", () => {
    expect(porId("fantastica-china")).toMatchObject({ saludo: "Estimado Zhou Fan, estimada Beibei:", contactoReservas: "Zhou Fan", trato: "usted", idioma: "es",
      copiasReservas: ["zhoufan@fantasticachina.com", "beibei@fantasticachina.com"] });
    expect(porId("exotic-escapes")).toMatchObject({ saludo: "Estimada Priya:", contactoReservas: "Priya Chauhan", trato: "usted", idioma: "es",
      copiasReservas: ["priya.chauhan@exoticescapes.co.in", "angela.ballen@exoticescapes.co.in"] });
    expect(porId("extime-travel")).toMatchObject({ saludo: "Estimada Amandine:", contactoReservas: "Amandine Da Cal Alves", trato: "usted", idioma: "es" });
    for (const id of ["destino-colombia", "inca-world-peru", "jordan-experience", "turismo-asiatico"]) {
      expect(porId(id), id).toMatchObject({ saludo: "Estimado equipo de reservas:", contactoReservas: null, trato: "usted", idioma: "es" });
    }
    expect(porId("big-bus-tours")).toMatchObject({ saludo: "Dear Reservations Team,", trato: "usted", idioma: "en" });
    const sql = sqlConfigInicial(CONFIG_RESERVA_INICIAL, "2026-12-11T00:00:00.000Z");
    expect(sql).toContain(`"saludo"='Estimada Priya:'`);
    expect(sql).toContain(`"trato"='usted'`);
    expect(sql).not.toMatch(/"idioma"/); // el idioma vive en la ficha del proveedor; este SQL no lo cambia
  });

  it("REQ-11303: solo Fantástica China tiene convenio firmado (v6, 16-12); cada uno lleva su fuente con referencia y fecha", () => {
    const tipos = Object.fromEntries(CONFIG_RESERVA_INICIAL.map((c) => [c.proveedorId, c.fuente?.tipo]));
    expect(tipos).toEqual({ "fantastica-china": "convenio_firmado", "exotic-escapes": "correo_acordado", "destino-colombia": "correo_acordado",
      "inca-world-peru": "correo_acordado", "jordan-experience": "correo_acordado", "turismo-asiatico": "terminos",
      "extime-travel": "terminos", "big-bus-tours": "terminos" });
    for (const c of CONFIG_RESERVA_INICIAL) {
      expect(c.fuente!.referencia.length, c.proveedorId).toBeGreaterThan(40);
      expect(c.terminos, c.proveedorId).not.toBeNull();
      expect(c.fuente!.canal, c.proveedorId).toBe(c.canalReserva);
    }
    expect(porId("fantastica-china").fuente).toMatchObject({ fecha: "2026-12-16", correos: ["operacion03@fantasticachina.com"], sinFuente: ["copiasReservas"] });
    expect(porId("destino-colombia").fuente!.correos).toEqual(["reservas5@destinocolombia.com", "grupos2@destinocolombia.com"]);
  });

  it("REQ-11303: Exotic queda inválida hasta que confirme su buzón de reservas (spain@ es de reclamaciones); los otros 7 valen", () => {
    expect(motivoConfigInvalida(porId("exotic-escapes"))).toMatch(/correoReservas sin fuente/);
    for (const c of CONFIG_RESERVA_INICIAL.filter((x) => x.proveedorId !== "exotic-escapes")) expect(motivoConfigInvalida(c), c.proveedorId).toBeNull();
  });

  it("REQ-11303: datos que pide cada fuente (Destino Colombia vuelos y Turismo Asiático teléfono por sus T&C; Extime sin pasaporte ni vuelos)", () => {
    expect(porId("destino-colombia").datosObligatorios).toEqual(["nombres", "documento", "fechas", "vuelos"]);
    expect(porId("turismo-asiatico").datosObligatorios).toEqual(["nombres", "pasaporte", "vuelos", "contacto"]);
    expect(porId("extime-travel").datosObligatorios).toEqual(["nombres", "recogida", "contacto"]);
    expect(porId("exotic-escapes")).toMatchObject({ plazoHoras: 48, datosObligatorios: ["nombres", "pasaporte", "habitaciones", "regimen", "vuelos"] });
  });

  it("REQ-11303: el SQL carga fuente y términos en JSON, se relee igual y no lleva netos, comisiones ni cuentas", () => {
    const sql = sqlConfigInicial(CONFIG_RESERVA_INICIAL, "2026-12-11T00:00:00.000Z");
    expect(sql.match(/"fuenteReserva"='\{/g)).toHaveLength(8);
    expect(sql.match(/"terminosReserva"='\{/g)).toHaveLength(8);
    expect(sql).not.toMatch(/neto|comisi|clabe|iban|cuenta|swift/i);
    const dc = porId("destino-colombia");
    const fila = { id: dc.proveedorId, canalReserva: dc.canalReserva, correoReservas: dc.correoReservas, correoGrupos: JSON.stringify(dc.correoGrupos),
      copiasReservas: "[]", datosObligatorios: JSON.stringify(dc.datosObligatorios), fuenteReserva: JSON.stringify(dc.fuente), terminosReserva: JSON.stringify(dc.terminos) };
    expect(leerConfigReserva(fila)).toMatchObject({ fuente: dc.fuente, terminos: dc.terminos });
  });
});

describe("REQ-11864: emergencias en destino según contratos y Archivo", () => {
  it("REQ-11864: cada operador que dio número lo lleva con su fuente; sin número, nada inventado", () => {
    for (const id of ["fantastica-china", "jordan-experience", "exotic-escapes", "inca-world-peru", "turismo-asiatico", "extime-travel"]) {
      expect(emergenciaDe(id)?.telefono).toMatch(/^\+\d/);
      expect(emergenciaDe(id)?.fuente).toBeTruthy();
    }
    expect(emergenciaDe("destino-colombia")).toBeNull();
    expect(emergenciaDe("big-bus-tours")).toBeNull();
  });
});
