import { describe, expect, it } from "vitest";
import { textoBotonPago } from "./boton-pago-copy";

describe("textoBotonPago", () => {
  it("REQ-11701: sin tarjeta guardada dice «Pagar»", () => {
    expect(textoBotonPago({ kind: "pago", ofreceGuardar: true }, "es")).toBe("Pagar");
  });
  it("REQ-11701: con tarjeta guardada muestra los 4 últimos dígitos", () => {
    expect(textoBotonPago({ kind: "un_toque", marca: "visa", ultimos4: "1234" }, "es")).toBe("Pagar con tu tarjeta •••• 1234");
    expect(textoBotonPago({ kind: "un_toque", marca: "visa", ultimos4: "1234" }, "en")).toBe("Pay with your card •••• 1234");
  });
  it("REQ-11701: idioma desconocido cae a español y los 6 idiomas tienen texto", () => {
    expect(textoBotonPago({ kind: "pago", ofreceGuardar: true }, "xx")).toBe("Pagar");
    for (const l of ["es", "en", "pt", "fr", "it", "de"]) expect(textoBotonPago({ kind: "pago", ofreceGuardar: true }, l)).toBeTruthy();
  });
});
