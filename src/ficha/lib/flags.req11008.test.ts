import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { wranglerVars } from "../../site/lib/pages";
import { localCurrencyOn } from "./flags";

import { expandirWrangler } from "@/site/lib/banderas";
describe("REQ-11008 lote 04: LOCAL_CURRENCY_ENABLED", () => {
  // REQ-10875
  it("REQ-10875: wrangler.jsonc la deja encendida y la ficha la lee como encendida; el regreso \"false\" la apaga", () => {
    const vars = wranglerVars(expandirWrangler(readFileSync("wrangler.jsonc", "utf8")));
    expect(vars.LOCAL_CURRENCY_ENABLED).toBe("true");
    expect(localCurrencyOn(vars)).toBe(true);
    expect(localCurrencyOn({ ...vars, LOCAL_CURRENCY_ENABLED: "false" })).toBe(false);
  });
});
