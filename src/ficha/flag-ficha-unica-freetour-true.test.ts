// REQ-11103: FICHA_UNICA_FREETOUR_ENABLED a "true" (orden literal del PO, 5-12-2026: «enciende FREETOUR»), tras la
// comparación vieja vs nueva y la revisión de cumplimiento de #898 (REQ-11078…11080, `claude/freetour-revision-encendido-
// 2026-12-05.md`). Solo la plantilla: la promoción (post-tour, chatbot) sigue apagada hasta la respuesta escrita de Ignacio.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { fichaUnicaOn } from "./lib/flags";

import { expandirWrangler } from "@/site/lib/banderas";
const wrangler = expandirWrangler(readFileSync("wrangler.jsonc", "utf8"));
const valor = (name: string) => wrangler.match(new RegExp(`"${name}":\\s*"([^"]*)"`))?.[1];
const vars = { FICHA_UNICA_FREETOUR_ENABLED: valor("FICHA_UNICA_FREETOUR_ENABLED") };

describe("REQ-11103: plantilla única de FREETOUR en producción", () => {
  it("REQ-11103: wrangler.jsonc trae FICHA_UNICA_FREETOUR_ENABLED = \"true\"", () => {
    expect(vars.FICHA_UNICA_FREETOUR_ENABLED).toBe("true");
  });
  it("REQ-11103: con ese valor, una ficha de FREETOUR en el host de producción usa la plantilla única; el regreso es \"preview\"", () => {
    expect(fichaUnicaOn(vars, "freetour", "travelpuzzle.com.mx")).toBe(true);
    expect(fichaUnicaOn(vars, "freetour", "www.travelpuzzle.com.mx")).toBe(true);
    expect(fichaUnicaOn({ FICHA_UNICA_FREETOUR_ENABLED: "preview" }, "freetour", "travelpuzzle.com.mx")).toBe(false);
  });
  it("REQ-11103 · REQ-11201: el post-tour de FREETOUR se enciende con consentimiento (PO, 11-12-2026)", () => {
    // REQ-11201: el post-tour se enciende por decisión del PO (11-12-2026), solo con consentimiento (REQ-11204).
    expect(valor("FREETOUR_POSTTOUR_PROMO_ENABLED")).toBe("true");
    // REQ-11205: el chatbot (Mila) se enciende por decisión del PO del 10-12-2026; la promoción post-tour sigue apagada.
    expect(valor("FREETOUR_CHATBOT_ENABLED")).toBe("true");
  });
});
