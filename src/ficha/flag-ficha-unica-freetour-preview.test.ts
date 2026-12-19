// REQ-11078: FICHA_UNICA_FREETOUR_ENABLED en "preview" (PO 5-12-2026: «sí y con el resto que corresponda a este frente»;
// firma 3 del 1-12-2026, REQ-10911: comparación vieja vs nueva con capturas antes de encender). En las versiones sin tráfico
// (*.workers.dev, localhost) la ficha de FREETOUR sale con la plantilla única para la comparación y la revisión de
// cumplimiento; en producción (host real) sigue la ficha de hoy. Encender en "true" es OK del PO en el momento.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { fichaUnicaOn } from "./lib/flags";

import { expandirWrangler } from "@/site/lib/banderas";
const wrangler = expandirWrangler(readFileSync("wrangler.jsonc", "utf8"));
const valor = (name: string) => wrangler.match(new RegExp(`"${name}":\\s*"([^"]*)"`))?.[1];
// REQ-11103 la pasó a "true": este archivo prueba el modo "preview" (el regreso) con el valor fijo.
const vars = { FICHA_UNICA_FREETOUR_ENABLED: "preview" };

describe("REQ-11078: plantilla única de FREETOUR solo en versiones sin tráfico", () => {
  it("REQ-11078 (REEMPLAZADO en parte por REQ-11103): wrangler.jsonc ya no la deja apagada", () => {
    expect(["preview", "true"]).toContain(valor("FICHA_UNICA_FREETOUR_ENABLED"));
  });
  it("REQ-11078: producción sigue con la ficha de hoy; el preview y localhost muestran la nueva", () => {
    expect(fichaUnicaOn(vars, "freetour", "travelpuzzle.com.mx")).toBe(false);
    expect(fichaUnicaOn(vars, "freetour", "www.travelpuzzle.com.mx")).toBe(false);
    expect(fichaUnicaOn(vars, "freetour", "pr-900-travel-puzzle-web.adrianrodvarmxb.workers.dev")).toBe(true);
    expect(fichaUnicaOn(vars, "freetour", "localhost:3000")).toBe(true);
  });
  it("REQ-11078 · REQ-11201: post-tour de FREETOUR encendido con consentimiento (PO, 11-12-2026)", () => {
    // REQ-11201: el post-tour se enciende por decisión del PO (11-12-2026), solo con consentimiento (REQ-11204).
    expect(valor("FREETOUR_POSTTOUR_PROMO_ENABLED")).toBe("true");
    // REQ-11205: el chatbot (Mila) se enciende por decisión del PO del 10-12-2026; la promoción post-tour sigue apagada.
    expect(valor("FREETOUR_CHATBOT_ENABLED")).toBe("true");
  });
});
