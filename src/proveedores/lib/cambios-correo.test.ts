// REQ-10680: correo de aplicación al proveedor con el detalle de cada cambio, como quedó leído.
import { describe, expect, it } from "vitest";
import { cuerpoAplicacion, gruposDeCorreo } from "./cambios-correo";

const f = { proveedorId: "demo", producto: "Ruta de prueba", concepto: "nino" as const, nombre: null, netoAntes: 1000, netoNuevo: 1100, moneda: "USD" as const, desde: "2027-04-01", origen: JSON.stringify({ fuente: { mensajeId: "<m1@x>" } }) };

describe("REQ-10680: detalle al proveedor", () => {
  it("REQ-10680: en español lleva producto, precio, antes, después y fecha, y pide avisar si algo está mal", () => {
    const t = cuerpoAplicacion("es", [f, { ...f, concepto: "temporada" as const, nombre: "Alta" }], "Ana");
    expect(t).toMatch(/Hola, Ana:/); expect(t).toMatch(/Ruta de prueba, niño: de 1,000 USD a 1,100 USD, desde el 1 de abril de 2027/);
    expect(t).toMatch(/temporada Alta/); expect(t).toMatch(/respondan a este correo/);
  });
  it("REQ-10680: en inglés no queda nada en español", () => {
    const t = cuerpoAplicacion("en", [f]);
    expect(t).toMatch(/Hello,/); expect(t).toMatch(/Ruta de prueba, child: from 1,000 USD to 1,100 USD, from April 1, 2027/);
    expect(t).not.toMatch(/niño|desde|Hola/);
  });
  it("REQ-10680: nunca el margen, el precio de la página ni un acuerdo que quizá no existe", () => {
    for (const i of ["es", "en"] as const) expect(cuerpoAplicacion(i, [{ ...f, precios: '[{"antes":1300,"despues":1430}]' } as never])).not.toMatch(/1,?300|1,?430|margen|margin|markup|%|acuerdo|agreement/i);
  });
  it("REQ-10680: un correo por proveedor y por mensaje suyo, para contestar en su hilo", () => {
    const g = gruposDeCorreo([f, { ...f, producto: "Otra" }, { ...f, origen: JSON.stringify({ fuente: { mensajeId: "<m2@x>" } }) }, { ...f, proveedorId: "otro", origen: "{}" }]);
    expect(g.map((x) => [x.proveedorId, x.mensajeId, x.filas.length])).toEqual([["demo", "<m1@x>", 2], ["demo", "<m2@x>", 1], ["otro", undefined, 1]]);
  });
});
