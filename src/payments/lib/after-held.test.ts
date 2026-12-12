import { describe, expect, it } from "vitest";
import { componerAfterHeld } from "./after-held";

describe("ganchos tras la retención (REQ-11263)", () => {
  it("REQ-11263: Tangol y la reserva al proveedor corren los dos; si uno falla, el otro sigue", async () => {
    const corridos: string[] = [];
    const logs: string[] = [];
    const { afterHeld } = componerAfterHeld([
      async () => { throw new Error("tangol caído"); },
      async (ref) => { corridos.push(ref); return "enviada"; },
    ], (m) => logs.push(m));
    expect(await afterHeld!("SOL-1")).toEqual([null, "enviada"]);
    expect(corridos).toEqual(["SOL-1"]);
    expect(logs[0]).toContain("tangol caído");
  });

  it("REQ-11263: sin ganchos (Tangol apagado y nada más) no agrega afterHeld", () => {
    expect(componerAfterHeld([undefined])).toEqual({});
  });
});
