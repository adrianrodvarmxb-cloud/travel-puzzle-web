import { describe, it, expect } from "vitest";
import { correrEtapa } from "./etapas";

describe("REQ-11054: etapas aisladas del cron", () => {
  it("REQ-11054: si una etapa lanza, devuelve { etapa, error } y no rompe la siguiente", async () => {
    const errores: { etapa: string; error: string }[] = [];
    const a = await correrEtapa("revision", async () => { throw new Error("D1 ocupada"); }, errores);
    const b = await correrEtapa("tarifas", async () => 3, errores);
    expect(a).toBeNull();
    expect(b).toBe(3);
    expect(errores).toEqual([{ etapa: "revision", error: "D1 ocupada" }]);
  });
});
