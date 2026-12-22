import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { freetourPromoFlags } from "./lib/promo-policy";

import { expandirWrangler } from "@/site/lib/banderas";
const w = expandirWrangler(readFileSync("wrangler.jsonc", "utf8"));
const valor = (k: string) => w.match(new RegExp(`"${k}":\\s*"([^"]*)"`))?.[1];

describe("REQ-11201: FREETOUR en el correo de después del tour, encendido", () => {
  it("REQ-11201: wrangler.jsonc trae FREETOUR_POSTTOUR_PROMO_ENABLED = \"true\"", () => {
    expect(valor("FREETOUR_POSTTOUR_PROMO_ENABLED")).toBe("true");
    expect(freetourPromoFlags({ FREETOUR_POSTTOUR_PROMO_ENABLED: valor("FREETOUR_POSTTOUR_PROMO_ENABLED") }).postTourPromo).toBe(true);
  });
});
