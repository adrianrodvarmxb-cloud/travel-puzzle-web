// REQ-10670: lo que no se aplica solo queda como propuesta en /admin/tarifas y Adri y Claudia se enteran, sin netos.
import { describe, expect, it } from "vitest";
import { accionesDe, textoPropuestas } from "./cambios-propuesta";

const f = { tipo: "precio" as const, estado: "propuesta" as const, concepto: "adulto" as const, netoAntes: 1000, netoNuevo: 1080, tripId: "t1", optionId: "o1", motivo: "sin doble lectura del neto" };

describe("REQ-10670: qué se puede hacer con cada cambio", () => {
  it.each([
    ["precio con todo", {}, ["ligar", "autorizar", "descartar"]],
    ["más de 20 %", { estado: "por_autorizar" as const }, ["autorizar", "descartar"]],
    ["sin viaje", { tripId: null, optionId: null }, ["ligar", "descartar"]],
    ["sin neto anterior", { netoAntes: null }, ["ligar", "descartar"]],
    ["neto que no cuadra", { motivo: "el neto anterior no coincide con el último aplicado" }, ["ligar", "descartar"]],
    ["descripción", { tipo: "descripcion" as const, concepto: null, netoAntes: null, netoNuevo: null, tripId: null, optionId: null }, ["autorizar", "descartar"]],
    ["descripción aprobada", { tipo: "descripcion" as const, estado: "por_aplicar" as const }, ["cargado", "descartar"]],
    ["precio en espera de su fecha", { estado: "por_aplicar" as const }, ["descartar"]],
    ["precio aplicado", { estado: "aplicado" as const }, ["revertir"]],
    ["descripción cargada", { tipo: "descripcion" as const, estado: "aplicado" as const }, []],
    ["revertido", { estado: "revertido" as const }, []],
  ])("REQ-10670: %s", (_n, x, esperado) => {
    expect(accionesDe({ ...f, ...x })).toEqual(esperado);
  });
});

describe("REQ-10670: aviso de propuestas", () => {
  it("REQ-10670: una línea por propuesta, sin netos ni margen", () => {
    const t = textoPropuestas([{ numero: 4, proveedor: "Demo", producto: "Ruta", tipo: "descripcion", motivo: "" }, { numero: 5, proveedor: "Demo", producto: "Ruta 2", tipo: "precio", motivo: "falta elegir el viaje y la opción" }]);
    expect(t).toMatch(/2 propuestas/); expect(t).toMatch(/C-4: Demo, Ruta\. Descripción/); expect(t).toMatch(/C-5.*falta elegir el viaje/);
    expect(t).toMatch(/\/admin\/tarifas/); expect(t).not.toMatch(/neto|margen|USD/i);
  });
  it("REQ-10670: sin propuestas no hay aviso", () => expect(textoPropuestas([])).toBeNull());
});
