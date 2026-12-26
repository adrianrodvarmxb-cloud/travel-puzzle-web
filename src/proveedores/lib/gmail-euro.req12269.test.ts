// REQ-12269: el signo € no sale como «â‚¬».
import { describe, it, expect } from "vitest";
import { normalizarMensaje } from "./gmail";

const mensaje = (bytes: Buffer, charset: string) => ({ id: "1", internalDate: "1798000000000",
  payload: { mimeType: "text/plain", headers: [{ name: "Content-Type", value: `text/plain; charset="${charset}"` }], body: { data: bytes.toString("base64url") } } });

describe("REQ-12269: juego de caracteres del correo", () => {
  it("REQ-12269: UTF-8 declarado como iso-8859-1 o windows-1252 se lee bien", () => {
    for (const cs of ["iso-8859-1", "windows-1252"]) expect(normalizarMensaje(mensaje(Buffer.from("son €300K", "utf8"), cs), "h").texto).toBe("son €300K");
  });
  it("REQ-12269: un latin-1 de verdad se sigue leyendo", () => {
    expect(normalizarMensaje(mensaje(Buffer.from("Atención", "latin1"), "iso-8859-1"), "h").texto).toBe("Atención");
  });
});
