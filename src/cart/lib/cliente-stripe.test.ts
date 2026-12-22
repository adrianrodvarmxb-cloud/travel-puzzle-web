import { describe, it, expect } from "vitest";
import { guardarTarjetaPara } from "./cliente-stripe";

const sesion = { userId: "u1", email: "Ana@Correo.com" };
describe("guardarTarjetaPara", () => {
  it("REQ-11701: sin sesión, se ofrece guardar pero nunca se rellena ni se liga a una cuenta", () => {
    expect(guardarTarjetaPara({ sesion: null, emailSolicitud: "ana@correo.com", customerGuardado: "cus_A1" })).toEqual({ customer: null, userId: null });
  });
  it("REQ-11701: correo escrito a mano distinto al de la sesión: nunca la tarjeta de otro", () => {
    expect(guardarTarjetaPara({ sesion, emailSolicitud: "otro@correo.com", customerGuardado: "cus_A1" })).toEqual({ customer: null, userId: null });
  });
  it("REQ-11701: con sesión y su propio correo, rellena su tarjeta y liga el pago a su cuenta", () => {
    expect(guardarTarjetaPara({ sesion, emailSolicitud: " ana@correo.com ", customerGuardado: "cus_A1" })).toEqual({ customer: "cus_A1", userId: "u1" });
  });
  it("REQ-11701: con sesión y sin cliente guardado (o inválido), se liga a la cuenta sin rellenar", () => {
    expect(guardarTarjetaPara({ sesion, emailSolicitud: "ana@correo.com", customerGuardado: null })).toEqual({ customer: null, userId: "u1" });
    expect(guardarTarjetaPara({ sesion, emailSolicitud: "ana@correo.com", customerGuardado: "x" })).toEqual({ customer: null, userId: "u1" });
  });
});
