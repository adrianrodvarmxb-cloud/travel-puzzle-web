import { describe, expect, it } from "vitest";
import { pasoDelCargo } from "./cargo-al-confirmar";

const base = { autorizada: true, confirmado: true, correoEnviado: true, intentos: 0 };

describe("cargo al confirmar (dictamen 21-12-2026)", () => {
  it("REQ-11701: condición 3, sin confirmación del proveedor o sin correo enviado no se cobra", () => {
    expect(pasoDelCargo({ ...base, confirmado: false })).toEqual({ kind: "esperar" });
    expect(pasoDelCargo({ ...base, correoEnviado: false })).toEqual({ kind: "no_cobrar", motivo: "correo_no_enviado" });
    expect(pasoDelCargo({ ...base, autorizada: false })).toEqual({ kind: "no_cobrar", motivo: "sin_autorizacion" });
  });
  it("REQ-11701: con confirmación y correo, se cobra", () => {
    expect(pasoDelCargo(base)).toEqual({ kind: "cobrar" });
  });
  it("REQ-11701: condición 4, un solo intento; si se rechazó, enlace al cliente y nunca reintento", () => {
    expect(pasoDelCargo({ ...base, intentos: 1, resultado: "rechazado" })).toEqual({ kind: "enlace_al_cliente" });
    expect(pasoDelCargo({ ...base, intentos: 1, resultado: "requiere_verificacion" })).toEqual({ kind: "enlace_al_cliente" });
    expect(pasoDelCargo({ ...base, intentos: 1, resultado: "cobrado" })).toEqual({ kind: "listo" });
    expect(pasoDelCargo({ ...base, intentos: 2 })).toEqual({ kind: "enlace_al_cliente" });
  });
});
