import { describe, expect, it } from "vitest";
import { DIRECTORIO_APROBADO } from "@/proveedores/lib/directorio";
import { CONFIG_RESERVA_INICIAL, sqlConfigInicial } from "./config-inicial";

const porId = (id: string) => CONFIG_RESERVA_INICIAL.find((c) => c.proveedorId === id)!;

describe("config inicial de reserva por proveedor (REQ-11260)", () => {
  it("REQ-11260: cada proveedor existe en el directorio y comparte su zona horaria", () => {
    for (const c of CONFIG_RESERVA_INICIAL) {
      const p = DIRECTORIO_APROBADO.find((d) => d.id === c.proveedorId);
      expect(p, c.proveedorId).toBeDefined();
      expect(c.zonaHoraria, c.proveedorId).toBe(p!.zonaHoraria);
    }
  });

  it("REQ-11260: todos nacen apagados, sin cobro automático y sin aprobaciones previas", () => {
    expect(CONFIG_RESERVA_INICIAL).toHaveLength(8);
    for (const c of CONFIG_RESERVA_INICIAL) expect([c.reservaModo, c.cobroAuto, c.aprobadasPrevias]).toEqual(["apagado", false, 0]);
  });

  it("REQ-11260: buzones de reservas de cada convenio; Extime y Big Bus por portal; Tangol fuera (gate E)", () => {
    expect(porId("fantastica-china").correoReservas).toBe("operacion03@fantasticachina.com");
    expect(porId("exotic-escapes")).toMatchObject({ correoReservas: "spain@exoticescapes.co.in", plazoHoras: 48 });
    expect(porId("destino-colombia")).toMatchObject({ correoReservas: "reservas5@destinocolombia.com", correoGrupos: { desde: 21, correo: "grupos2@destinocolombia.com" } });
    expect(porId("inca-world-peru").correoReservas).toBe("centralincaworldtravel@gmail.com");
    expect(porId("jordan-experience")).toMatchObject({ correoReservas: "sales2@jordanexperience.com", copiasReservas: ["sales4@jordanexperience.com"] });
    expect(porId("turismo-asiatico").correoReservas).toBe("reservas@turismoasiatico.com");
    expect(porId("extime-travel")).toMatchObject({ canalReserva: "portal", correoReservas: null });
    expect(porId("big-bus-tours")).toMatchObject({ canalReserva: "portal", correoReservas: null });
    expect(CONFIG_RESERVA_INICIAL.find((c) => c.proveedorId === "tangol")).toBeUndefined();
    // sin plazo pactado: null = 24 h (gate A)
    expect(porId("fantastica-china").plazoHoras).toBeNull();
  });

  it("REQ-11260: el SQL solo actualiza la config por id y nunca enciende nada", () => {
    const sql = sqlConfigInicial(CONFIG_RESERVA_INICIAL, "2026-12-11T00:00:00.000Z");
    expect(sql.split("\n")).toHaveLength(8);
    expect(sql).not.toMatch(/INSERT|DELETE|reservaModo|cobroAuto|aprobadasPrevias/);
    expect(sql).toContain(`"correoGrupos"='{"desde":21,"correo":"grupos2@destinocolombia.com"}'`);
    expect(sql).not.toMatch(/neto|comisi|clabe|iban|cuenta/i);
  });
});
