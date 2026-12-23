// REQ-10684, REQ-10678: qué hace Mila con cada cambio de un proveedor sin API.
import { describe, expect, it } from "vitest";
import { cambioPct, decidirCambio, referencia, textoAplicado, textoSolicitud, type CambioPrevio } from "./cambios-regla";
import type { Cambio } from "./cambios-lista";

const precio = (monto: number, extra: Record<string, unknown> = {}, neto: Record<string, unknown> = {}): Cambio =>
  ({ id: "x1", proveedor: "demo", tipo: "precio", producto: "Ruta de prueba", concepto: "adulto", desde: "2027-04-01",
    neto: { monto, moneda: "USD", montoVerificado: monto, anterior: 1000, ...neto }, fuente: { mensajeId: "<m@x>", fecha: "2026-12-20" }, ...extra }) as Cambio;
const liga = { vigente: null, tripId: "t1", optionId: "o1" };

describe("REQ-10684: tope del 20 %", () => {
  it.each([[1199, "por_aplicar"], [1200, "por_aplicar"], [1201, "por_autorizar"], [800, "por_aplicar"], [799, "por_autorizar"]])("REQ-10684: de 1000 a %d queda %s", (n, estado) => {
    expect(decidirCambio(precio(n), liga).estado).toBe(estado);
  });
  it("REQ-10684: el 20 % exacto con decimales no se pasa por redondeo", () => {
    expect(decidirCambio(precio(60.12, {}, { anterior: 50.1 }), liga).estado).toBe("por_aplicar");
  });
  it("REQ-10684: el mismo neto no es un cambio", () => {
    expect(decidirCambio(precio(1000), liga).estado).toBe("descartado");
  });
});

describe("REQ-10678: sin dato completo no se aplica solo, queda como propuesta", () => {
  it.each([
    ["sin doble lectura", precio(1080, {}, { montoVerificado: undefined }), liga, /doble lectura/],
    ["doble lectura distinta", precio(1080, {}, { montoVerificado: 1090 }), liga, /doble lectura/],
    ["sin decir a qué precio aplica", precio(1080, { concepto: undefined }), liga, /a qué precio/],
    ["sin neto anterior", precio(1080, {}, { anterior: undefined }), liga, /neto anterior/],
    ["neto anterior distinto del vigente", precio(1080), { ...liga, vigente: 1050 }, /no coincide/],
    ["sin viaje ligado", precio(1080), { vigente: null, tripId: null, optionId: null }, /viaje/],
    ["descripción", { ...precio(1), tipo: "descripcion", texto: "nuevo texto" } as Cambio, liga, /no es precio/],
  ])("REQ-10678: %s", (_n, c, ref, motivo) => {
    const d = decidirCambio(c, ref);
    expect(d.estado).toBe("propuesta");
    expect(d.motivo).toMatch(motivo);
    expect(d.motivo).not.toMatch(/\d{3}/); // el motivo no lleva netos
  });
  it("REQ-10678: con neto vigente aplicado antes, no hace falta que el aviso lo repita", () => {
    expect(decidirCambio(precio(1080, {}, { anterior: undefined }), { ...liga, vigente: 1000 })).toMatchObject({ estado: "por_aplicar", netoAntes: 1000 });
  });
});

describe("REQ-10684: neto vigente y viaje ligado salen de los cambios anteriores", () => {
  const p = (x: Partial<CambioPrevio>): CambioPrevio => ({ id: "p", tipo: "precio", producto: "Ruta de Prueba", concepto: "adulto", nombre: null, moneda: "USD", netoNuevo: 1000, estado: "aplicado", tripId: "t1", optionId: "o1", aplicadoEn: "2026-12-01", ...x });
  const c = { id: "x1", producto: "Ruta de prueba", concepto: "adulto" as const, moneda: "USD" as const };
  it("REQ-10684: toma el último aplicado del mismo producto y precio; uno revertido no cuenta", () => {
    expect(referencia([p({}), p({ id: "q", netoNuevo: 1050, aplicadoEn: "2026-12-10" }), p({ id: "r", netoNuevo: 2000, estado: "revertido", aplicadoEn: "2026-12-12" })], c)).toEqual({ vigente: 1050, tripId: "t1", optionId: "o1" });
  });
  it("REQ-10684: otro producto, otro precio u otra moneda no dan neto vigente", () => {
    expect(referencia([p({ producto: "Otra ruta" })], c)).toEqual({ vigente: null, tripId: null, optionId: null });
    expect(referencia([p({ concepto: "nino" })], c)).toEqual({ vigente: null, tripId: "t1", optionId: "o1" });
    expect(referencia([p({ moneda: "EUR" })], c).vigente).toBeNull();
  });
  it("REQ-10678: si el mismo producto se ligó a dos viajes, no adivina", () => {
    expect(referencia([p({}), p({ id: "q", tripId: "t2" })], c)).toMatchObject({ tripId: null, optionId: null });
  });
});

describe("REQ-10684: textos para Adri y Claudia", () => {
  const f = { numero: 3, producto: "Ruta de prueba", concepto: "adulto" as const, nombre: null, netoAntes: 1000, netoNuevo: 900, moneda: "USD" as const, desde: "2027-04-01", autorizadoPor: null };
  it("REQ-10684: una baja también se avisa, con antes y después en la página", () => {
    const t = textoAplicado(f, "Demo", [{ concepto: "adulto", antes: 1300, despues: 1170 }]);
    expect(t).toMatch(/C-3/); expect(t).toMatch(/-10 %/); expect(t).toMatch(/de 1,300 a 1,170/);
  });
  it("REQ-10684: la solicitud dice el porcentaje y que basta uno de los dos", () => {
    expect(textoSolicitud({ ...f, netoNuevo: 1300 }, "Demo")).toMatch(/\+30 %[^]*cualquiera de los dos/);
    expect(cambioPct(1000, 1300)).toBeCloseTo(30);
  });
});
