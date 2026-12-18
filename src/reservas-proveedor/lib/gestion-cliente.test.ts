// REQ-11348, REQ-11349, REQ-11352: el aviso al proveedor cuando el viajero cancela o pide otra fecha.
// npx vitest run src/reservas-proveedor/lib/gestion-cliente.test.ts
import { describe, expect, it } from "vitest";
import { armarAvisoGestion, alCancelar, proveedorLaConoce, type CanalProveedor } from "./gestion-cliente";
import { diagnosticoConfigReserva } from "./config";
import { CONFIG_RESERVA_INICIAL, sqlConfigInicial } from "./config-inicial";

const canal = (o: Partial<CanalProveedor> = {}): CanalProveedor => ({ proveedorId: "jordan-experience", para: ["sales2@jordanexperience.com"], cc: ["sales4@jordanexperience.com"],
  idioma: "es", saludo: null, trato: "usted", inReplyTo: "<m1@x>", ...o });
const base = { ref: "SOL-20261212-AAAA", viaje: "Petra y Wadi Rum", fecha: "2027-04-02", hora: "08:00" };

describe("REQ-11348, REQ-11349: aviso al proveedor por su canal", () => {
  it("REQ-11348: cancelación en el hilo, con su saludo genérico de usted, copias del convenio y copias internas", () => {
    const c = armarAvisoGestion(canal(), { ...base, tipo: "cancelacion", estabaPendiente: true })!;
    expect(c.subject).toBe("Re: [TP-SOL-20261212-AAAA] Cancelación · Petra y Wadi Rum");
    expect(c.text.startsWith("Estimado equipo de reservas:")).toBe(true);
    expect(c.text).toMatch(/Les pedimos darla de baja/);
    expect(c.cc).toContain("sales4@jordanexperience.com");
    expect(c.inReplyTo).toBe("<m1@x>");
  });
  it("REQ-11349: cambio de fecha en inglés y de tú en español", () => {
    const en = armarAvisoGestion(canal({ idioma: "en", saludo: "Dear Priya," }), { ...base, tipo: "cambio_fecha", nueva: { fecha: "2027-04-05", hora: null } })!;
    expect(en.subject).toBe("Re: [TP-SOL-20261212-AAAA] Date change · Petra y Wadi Rum");
    expect(en.text).toMatch(/^Dear Priya,/);
    expect(en.text).toMatch(/from 2027-04-02 08:00 to 2027-04-05/);
    const tu = armarAvisoGestion(canal({ trato: "tu", inReplyTo: null }), { ...base, tipo: "cambio_fecha", nueva: { fecha: "2027-04-05" } })!;
    expect(tu.subject).toBe("[TP-SOL-20261212-AAAA] Cambio de fecha · Petra y Wadi Rum");
    expect(tu.text).toMatch(/nos confirmes lugar/);
  });
  it("REQ-11352: nunca sale con montos ni a un dominio bloqueado; sin fecha nueva no hay cambio", () => {
    expect(armarAvisoGestion(canal(), { ...base, viaje: "Tour $1,500 MXN", tipo: "cancelacion" })).toBeNull();
    expect(armarAvisoGestion(canal(), { ...base, tipo: "cambio_fecha" })).toBeNull();
  });
  it("REQ-11348: qué se hace con cada estado de la solicitud", () => {
    expect(["pendiente_aprobacion", "enviada", "recordada", "revision"].map((e) => alCancelar(e as never))).toEqual(["invalidar", "invalidar", "invalidar", "invalidar"]);
    expect(alCancelar("confirmada")).toBe("confirmada");
    expect(alCancelar("vencida")).toBe("nada");
    expect(proveedorLaConoce("pendiente_aprobacion")).toBe(false);
    expect(proveedorLaConoce("enviada")).toBe(true);
  });
});

describe("REQ-11351, REQ-11352: diagnóstico de la config de reservas", () => {
  const fila = (id: string) => {
    const c = CONFIG_RESERVA_INICIAL.find((x) => x.proveedorId === id)!;
    return { id, canalReserva: c.canalReserva, correoReservas: c.correoReservas, correoGrupos: c.correoGrupos ? JSON.stringify(c.correoGrupos) : null,
      copiasReservas: JSON.stringify(c.copiasReservas), fuenteReserva: JSON.stringify(c.fuente), terminosReserva: JSON.stringify(c.terminos) };
  };
  it("REQ-11352: Exotic (buzón sin autorizar) no tiene canal, con el motivo; sus términos sí valen (REQ-11351)", () => {
    const d = diagnosticoConfigReserva(fila("exotic-escapes"));
    expect(d.config).toBeNull();
    expect(d.motivo).toMatch(/correoReservas sin fuente|no autorizado/);
    expect(d.terminos?.cancelacion).toMatch(/25 % de 28 a 21 días/);
  });
  it("REQ-11352: Jordan tiene canal válido; sin fila: no ligado", () => {
    expect(diagnosticoConfigReserva(fila("jordan-experience"))).toMatchObject({ motivo: null, config: { correoReservas: "sales2@jordanexperience.com" } });
    expect(diagnosticoConfigReserva(null).motivo).toMatch(/no está ligado/);
  });
  it("REQ-11351: un borrador sin firmar no da términos; los tramos opcionales se validan", () => {
    const f = { ...fila("jordan-experience"), fuenteReserva: JSON.stringify({ tipo: "borrador", referencia: "borrador v5", fecha: "2026-11-01", canal: "correo", correos: [] }) };
    expect(diagnosticoConfigReserva(f).terminos).toBeNull();
    const t = { cancelacion: "Sin cargo hasta 15 días", cambios: "Sin gastos", pago: "Una semana antes", politica: { type: "custom", tiers: [{ daysBefore: 15, refundPct: 100 }, { daysBefore: 7, refundPct: 50 }] } };
    expect(diagnosticoConfigReserva({ ...fila("jordan-experience"), terminosReserva: JSON.stringify(t) }).terminos?.politica?.tiers).toHaveLength(2);
    // REQ-11303 (17-12): solo un convenio firmado trae tramos en la config inicial.
    for (const c of CONFIG_RESERVA_INICIAL) {
      const conTramos = /"politica"/.test(sqlConfigInicial([c], "2026-12-12"));
      expect(conTramos, c.proveedorId).toBe(c.fuente?.tipo === "convenio_firmado");
    }
  });
});
