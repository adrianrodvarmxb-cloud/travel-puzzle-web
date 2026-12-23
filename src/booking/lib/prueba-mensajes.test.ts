import { describe, expect, it } from "vitest";
import { validarPrueba } from "./prueba-mensajes";

describe("REQ-12273: la prueba de mensajes solo toca la reserva de prueba de Mpika", () => {
  it("REQ-12273: solo refNumber del tour 6782", () => {
    expect(validarPrueba({ accion: "leer", ref: "6782-20261104175548-748" })).toBeNull();
    expect(validarPrueba({ accion: "leer", ref: "14346-20261104175548-748" })).toMatch(/6782/);
    expect(validarPrueba({ accion: "enviar", ref: "6782-1", texto: "" })).toMatch(/texto/);
    expect(validarPrueba({ accion: "enviar", ref: "6782-1", texto: "ver www.ejemplo.com" })).toMatch(/texto/);
    expect(validarPrueba({ accion: "enviar", ref: "6782-1", texto: "Prueba" })).toBeNull();
    expect(validarPrueba({ accion: "borrar", ref: "6782-1" })).toMatch(/acción/);
  });
});
