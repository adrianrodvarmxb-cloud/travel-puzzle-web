import { describe, expect, it } from "vitest";
import { conReintento } from "./reintento";

const bloqueada = () => Object.assign(new Error("D1_ERROR: Currently processing a long-running import."), {});

function base(fallas: number, error: () => Error = bloqueada) {
  let n = 0;
  const stmt = {
    bind: () => stmt,
    all: async () => {
      if (n++ < fallas) throw error();
      return { results: [n] };
    },
  };
  return { db: { prepare: (_: string) => stmt }, intentos: () => n };
}
const sinEspera = async () => {};

describe("REQ-11898: lectura durante un import largo de D1", () => {
  it("REQ-11898: reintenta y responde cuando el import termina", async () => {
    const b = base(2);
    await expect(conReintento(b.db, sinEspera).prepare("q").bind().all()).resolves.toEqual({ results: [3] });
    expect(b.intentos()).toBe(3);
  });
  it("REQ-11898: se rinde tras tres reintentos", async () => {
    const b = base(9);
    await expect(conReintento(b.db, sinEspera).prepare("q").all()).rejects.toThrow("long-running import");
    expect(b.intentos()).toBe(4);
  });
  it("REQ-11898: otros errores no se reintentan", async () => {
    const b = base(9, () => new Error("D1_ERROR: no such table"));
    await expect(conReintento(b.db, sinEspera).prepare("q").all()).rejects.toThrow("no such table");
    expect(b.intentos()).toBe(1);
  });
});
