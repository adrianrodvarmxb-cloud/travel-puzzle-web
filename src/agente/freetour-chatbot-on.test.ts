// REQ-11205: FREETOUR_CHATBOT_ENABLED encendida para Mila (PO, 10-12-2026 14:58 CDMX: «Sí, con el sí de soporte»).
// npx vitest run src/agente/freetour-chatbot-on.test.ts
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { freetourPromoFlags } from "@/freetour/lib/promo-policy";

import { expandirWrangler } from "@/site/lib/banderas";
const w = expandirWrangler(readFileSync("wrangler.jsonc", "utf8"));
const valor = (k: string) => w.match(new RegExp(`"${k}": "([^"]*)"`))?.[1];

describe("REQ-11205: FREETOUR para Mila encendido", () => {
  it("REQ-11205: wrangler.jsonc trae FREETOUR_CHATBOT_ENABLED = \"true\" (y el post-tour, REQ-11201)", () => {
    expect(valor("FREETOUR_CHATBOT_ENABLED")).toBe("true");
    expect(valor("FREETOUR_POSTTOUR_PROMO_ENABLED")).toBe("true"); // REQ-11201 (PO, 11-12-2026)
    expect(freetourPromoFlags({ FREETOUR_CHATBOT_ENABLED: valor("FREETOUR_CHATBOT_ENABLED") }).chatbot).toBe(true);
  });
  it("REQ-11205: la autorización queda registrada en docs/freetour/autorizaciones.md", () => {
    expect(readFileSync("docs/freetour/autorizaciones.md", "utf8")).toMatch(/2026-12-10 \| Decisión del PO.*FREETOUR_CHATBOT_ENABLED/);
  });
});
