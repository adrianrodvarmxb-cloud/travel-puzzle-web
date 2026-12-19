import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { wranglerVars } from "@/site/lib/pages";
import { geoAttributionFor, GEO_SOURCES_IN_PRODUCTION } from "./attribution";

import { expandirWrangler } from "@/site/lib/banderas";
// REQ-355
describe("REQ-355: atribución «GeoNames CC BY 4.0» en /terminos", () => {
  const vars = wranglerVars(expandirWrangler(readFileSync("wrangler.jsonc", "utf8")));

  it("REQ-355: con GEO_ATTRIBUTION_ENABLED de wrangler.jsonc, /terminos muestra la línea de GeoNames y el pie no", () => {
    expect(vars.GEO_ATTRIBUTION_ENABLED).toBe("true");
    const env = { GEO_ATTRIBUTION_ENABLED: vars.GEO_ATTRIBUTION_ENABLED };
    expect(geoAttributionFor("/terminos", env).map((a) => a.text)).toEqual(["Datos geográficos: GeoNames (geonames.org), licencia CC BY 4.0."]);
    expect(geoAttributionFor("/", env)).toEqual([]);
  });

  it("REQ-355: Wikidata solo aparece si entra a GEO_SOURCES_IN_PRODUCTION", () => {
    expect(GEO_SOURCES_IN_PRODUCTION).toContain("geonames");
    const wiki = geoAttributionFor("/terminos", { GEO_ATTRIBUTION_ENABLED: "true" }).some((a) => a.id === "wikidata");
    expect(wiki).toBe(GEO_SOURCES_IN_PRODUCTION.includes("wikidata"));
  });
});
