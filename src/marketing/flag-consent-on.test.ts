import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const wrangler = readFileSync("wrangler.jsonc", "utf8");
const valor = (name: string) => wrangler.match(new RegExp(`"${name}":\\s*"([^"]*)"`))?.[1];

describe("REQ-11221: casilla de recomendaciones encendida en producción", () => {
  it("REQ-11221: wrangler.jsonc trae MARKETING_CONSENT_ENABLED = \"true\"", () => {
    expect(valor("MARKETING_CONSENT_ENABLED")).toBe("true");
  });
  it("REQ-11221: el promo de FREETOUR después del tour va en su propio PR (sigue igual aquí)", () => {
    expect(valor("FREETOUR_POSTTOUR_PROMO_ENABLED")).toBe("false");
  });
});
