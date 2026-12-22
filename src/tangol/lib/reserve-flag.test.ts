import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { isTangolReserveOn } from "./reserve-flag";

import { expandirWrangler } from "@/site/lib/banderas";
describe("REQ-10566: bandera de la reserva automática de Tangol", () => {
  it("REQ-10566: solo \"true\" la enciende", () => {
    expect(isTangolReserveOn("true")).toBe(true);
    for (const v of [undefined, "", "false", "TRUE", "1", " true"]) expect(isTangolReserveOn(v)).toBe(false);
  });
  // REQ-10566: nació apagada. REQ-11314: encendida el 12-12-2026 por decisión del PO (opción B); REQ-11312 evita cobrar si la pasarela no está en vivo.
  it("REQ-11314: encendida en wrangler.jsonc (decisión del PO, 12-12-2026)", () => {
    expect(expandirWrangler(readFileSync("wrangler.jsonc", "utf8"))).toMatch(/"TANGOL_RESERVA_AUTO_ENABLED":\s*"true"/);
  });
});
