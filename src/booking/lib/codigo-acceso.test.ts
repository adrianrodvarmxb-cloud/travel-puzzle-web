import { describe, expect, it } from "vitest";
import { CODIGO_RESERVA_ON, MAX_INTENTOS, VIGENCIA_SEG, folioBuscado, generarCodigo, verificarCodigo } from "./codigo-acceso";

const bytes = new Uint8Array([1, 2, 3]);

describe("REQ-3405: código de 6 dígitos para «Mi reserva»", () => {
  it("REQ-3405: sigue apagado", () => expect(CODIGO_RESERVA_ON).toBe(false));
  it("REQ-3405: el folio se acepta con o sin «TP-»", () => {
    expect(folioBuscado(" tp-6782-20261030162746-244 ")).toBe("6782-20261030162746-244");
    expect(folioBuscado("x'; drop")).toBeNull();
  });
  it("REQ-3405: guarda solo la huella y el código correcto entra una sola vez", async () => {
    const { codigo, registro } = await generarCodigo("A1", bytes, 0);
    expect(codigo).toMatch(/^\d{6}$/);
    expect(JSON.stringify(registro)).not.toContain(codigo);
    const r = await verificarCodigo("A1", registro, codigo, 1000);
    expect(r.ok).toBe(true);
    expect((await verificarCodigo("A1", r.registro!, codigo, 2000)).ok).toBe(false);
  });
  it("REQ-3405: caduca a los 10 minutos y no sirve para otro folio", async () => {
    const { codigo, registro } = await generarCodigo("A1", bytes, 0);
    expect((await verificarCodigo("A1", registro, codigo, VIGENCIA_SEG * 1000 + 1)).ok).toBe(false);
    expect((await verificarCodigo("B2", registro, codigo, 1)).ok).toBe(false);
  });
  it("REQ-3405: al tercer error se bloquea aunque después acierte", async () => {
    let { registro } = await generarCodigo("A1", bytes, 0);
    const { codigo } = await generarCodigo("A1", bytes, 0);
    const mal = codigo === "000000" ? "111111" : "000000";
    for (let i = 0; i < MAX_INTENTOS; i++) registro = (await verificarCodigo("A1", registro, mal, 1)).registro!;
    expect((await verificarCodigo("A1", registro, codigo, 1)).ok).toBe(false);
  });
});
