// REQ-11078: FICHA_UNICA_FREETOUR_ENABLED en "preview" (PO 5-12-2026: «sí y con el resto que corresponda a este frente»;
// firma 3 del 1-12-2026, REQ-10911: comparación vieja vs nueva con capturas antes de encender). En las versiones sin tráfico
// (*.workers.dev, localhost) la ficha de FREETOUR sale con la plantilla única para la comparación y la revisión de
// cumplimiento; en producción (host real) sigue la ficha de hoy. Encender en "true" es OK del PO en el momento.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { fichaUnicaOn } from "./lib/flags";

const wrangler = readFileSync("wrangler.jsonc", "utf8");
const valor = (name: string) => wrangler.match(new RegExp(`"${name}":\\s*"([^"]*)"`))?.[1];
const vars = { FICHA_UNICA_FREETOUR_ENABLED: valor("FICHA_UNICA_FREETOUR_ENABLED") };

describe("REQ-11078: plantilla única de FREETOUR solo en versiones sin tráfico", () => {
  it("REQ-11078: wrangler.jsonc trae FICHA_UNICA_FREETOUR_ENABLED = \"preview\"", () => {
    expect(vars.FICHA_UNICA_FREETOUR_ENABLED).toBe("preview");
  });
  it("REQ-11078: producción sigue con la ficha de hoy; el preview y localhost muestran la nueva", () => {
    expect(fichaUnicaOn(vars, "freetour", "travelpuzzle.com.mx")).toBe(false);
    expect(fichaUnicaOn(vars, "freetour", "www.travelpuzzle.com.mx")).toBe(false);
    expect(fichaUnicaOn(vars, "freetour", "pr-900-travel-puzzle-web.adrianrodvarmxb.workers.dev")).toBe(true);
    expect(fichaUnicaOn(vars, "freetour", "localhost:3000")).toBe(true);
  });
  it("REQ-11078: las banderas de promoción de FREETOUR siguen apagadas (pedido de arranque, condición 2)", () => {
    expect(valor("FREETOUR_POSTTOUR_PROMO_ENABLED")).toBe("false");
    expect(valor("FREETOUR_CHATBOT_ENABLED")).toBe("false");
  });
});
