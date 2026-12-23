import { describe, expect, it } from "vitest";
import { entrarConCodigo, pedirCodigo, type CodigoDeps } from "./codigo-acceso";

function deps() {
  const kv = new Map<string, string>();
  const enviados: [string, string][] = [];
  const d: CodigoDeps = {
    buscar: async (ref) => (ref === "A1" ? { phone: "+52 55 1234 5678", manageToken: "tok_1234567890abcdef" } : null),
    kv: { get: async (k) => kv.get(k) ?? null, put: async (k, v) => void kv.set(k, v) },
    enviar: async (tel, codigo) => void enviados.push([tel, codigo]),
    bytes: () => new Uint8Array([9, 9, 9]),
    ahora: () => 0,
  };
  return { d, enviados, kv };
}

describe("REQ-3405: pedir y usar el código", () => {
  it("REQ-3405: manda el código al WhatsApp de la reserva y con él se entra", async () => {
    const { d, enviados } = deps();
    await pedirCodigo("TP-A1", d);
    expect(enviados[0][0]).toBe("525512345678");
    expect(await entrarConCodigo("TP-A1", enviados[0][1], d)).toBe("tok_1234567890abcdef");
    expect(await entrarConCodigo("TP-A1", enviados[0][1], d)).toBeNull();
  });
  it("REQ-3405: un folio que no existe no manda nada ni dice que no existe", async () => {
    const { d, enviados } = deps();
    await expect(pedirCodigo("TP-NOEXISTE", d)).resolves.toBeUndefined();
    expect(enviados).toEqual([]);
  });
  it("REQ-3405: máximo 3 envíos por folio", async () => {
    const { d, enviados } = deps();
    for (let i = 0; i < 5; i++) await pedirCodigo("A1", d);
    expect(enviados).toHaveLength(3);
  });
  it("REQ-3405: si Mila falla, la respuesta es la misma", async () => {
    const { d } = deps();
    d.enviar = async () => { throw new Error("502"); };
    await expect(pedirCodigo("A1", d)).resolves.toBeUndefined();
  });
});
