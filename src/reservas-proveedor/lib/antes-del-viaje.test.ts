import { describe, expect, it } from "vitest";
import { avisoPagoOperador, correoGuia, tareasDebidas } from "./antes-del-viaje";
import { CONFIG_RESERVA_INICIAL } from "./config-inicial";

const fc = CONFIG_RESERVA_INICIAL.find((c) => c.proveedorId === "fantastica-china")!;
const ahora = new Date("2027-01-01T12:00:00Z");

describe("REQ-11665, REQ-11666: tareas con el operador antes del viaje", () => {
  it("REQ-11665: Fantástica China recuerda el pago a 45 días de la llegada (cl. 3.5 del v6) y una sola vez", () => {
    expect(fc.antesDelViaje).toMatchObject({ pagoDias: 45, guiaDias: 10 });
    expect(fc.antesDelViaje!.fuente).toMatch(/3\.5/);
    expect(tareasDebidas("2027-03-01", ahora, fc.antesDelViaje, [])).toEqual([]); // 59 días
    expect(tareasDebidas("2027-02-10", ahora, fc.antesDelViaje, [])).toEqual(["pago"]); // 39 días
    expect(tareasDebidas("2027-02-10", ahora, fc.antesDelViaje, ["pago"])).toEqual([]);
  });

  it("REQ-11666: a 10 días toca pedir el guía (correo de Zhou Fan, 16-12-2026); después del viaje, nada", () => {
    expect(fc.antesDelViaje!.fuente).toMatch(/Zhou Fan/);
    expect(tareasDebidas("2027-01-08", ahora, fc.antesDelViaje, ["pago"])).toEqual(["guia"]);
    expect(tareasDebidas("2026-12-20", ahora, fc.antesDelViaje, [])).toEqual([]);
    expect(tareasDebidas("2027-01-08", ahora, null, [])).toEqual([]);
  });

  it("REQ-11665: el aviso de pago no lleva montos y dice que el agente no paga", () => {
    const a = avisoPagoOperador({ folio: "TP-ABCD", proveedor: "Fantástica China", viaje: "China clásica" }, { fecha: "2027-02-10", pagoDias: 45, pago: fc.terminos!.pago, confirmacion: "FC-1", fuente: "cl. 3.5" });
    expect(a.texto).toMatch(/factura/);
    expect(a.texto).toMatch(/no paga/);
    expect(a.texto).not.toMatch(/\$\s?\d/);
  });

  it("REQ-11666: el correo del guía responde en el hilo de la reserva con el saludo del proveedor y su firma", () => {
    const c = correoGuia({ proveedorId: "fantastica-china", saludo: fc.saludo, trato: "usted", para: ["operacion03@fantasticachina.com"], cc: fc.copiasReservas,
      folio: "TP-ABCD", viaje: "China clásica", fecha: "2027-01-08", idioma: "es", messageId: "<m1@tp>" })!;
    expect(c.to).toEqual(["operacion03@fantasticachina.com"]);
    expect(c.inReplyTo).toBe("<m1@tp>");
    expect(c.text).toMatch(/Estimado Zhou Fan/);
    expect(c.text).toMatch(/teléfono del guía/);
    expect(c.cc).toEqual(expect.arrayContaining(fc.copiasReservas));
    expect(c.idempotencyKey).toBe("reserva-TP-ABCD-guia");
  });
});
