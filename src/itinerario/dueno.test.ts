import { describe, expect, it } from "vitest";
import { esDueno } from "./load";

describe("quién abre el itinerario", () => {
  it("REQ-12282: solo la sesión con el correo de la compra", () => {
    expect(esDueno("Ana@Mail.com ", "ana@mail.com")).toBe(true);
    expect(esDueno("otro@mail.com", "ana@mail.com")).toBe(false);
    expect(esDueno(null, "ana@mail.com")).toBe(false);
  });
});
