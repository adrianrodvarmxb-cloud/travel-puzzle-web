import { describe, expect, it } from "vitest";
import { sinContacto, sinFrasesDeContacto } from "./sin-contacto";

describe("sinContacto", () => {
  it("REQ-12531: quita teléfonos, correos y enlaces de los textos del proveedor", () => {
    const t = sinContacto("Llama al +54 9 11 4991-4035 o (011) 4991 4035, escribe a a.b@tangol.com o visita www.tangol.com y https://wa.me/5491149914035");
    expect(t).not.toMatch(/4991|@|tangol|wa\.me|https/i);
  });
  it("REQ-12531: conserva horas, fechas, direcciones y saltos de línea", () => {
    const t = "Sal el 2027-01-05 10.00 o 05/01/2027 11.30.\nSal 09:00-18:00 el 2027-01-15.\nAv. Corrientes 1234, piso 2, C1043 (puerta 5).";
    expect(sinContacto(t)).toBe(t);
  });
  it("REQ-12531: la frase que traía el contacto se va completa; las demás se quedan", () => {
    expect(sinFrasesDeContacto("Nos vemos en la entrada. Mi número es +81 90 1234 5678. Lleva agua.")).toBe("Nos vemos en la entrada. Lleva agua.");
    expect(sinFrasesDeContacto("Dudas: +81 3 0000 0000")).toBe("");
  });
});
