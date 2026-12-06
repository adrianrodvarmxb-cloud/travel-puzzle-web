import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { isTangolReserveOn } from "./reserve-flag";

describe("REQ-10566: bandera de la reserva automática de Tangol", () => {
  it("REQ-10566: solo \"true\" la enciende", () => {
    expect(isTangolReserveOn("true")).toBe(true);
    for (const v of [undefined, "", "false", "TRUE", "1", " true"]) expect(isTangolReserveOn(v)).toBe(false);
  });
  it("REQ-10566: entra apagada en wrangler.jsonc", () => {
    expect(readFileSync("wrangler.jsonc", "utf8")).toMatch(/"TANGOL_RESERVA_AUTO_ENABLED":\s*"false"/);
  });
});
