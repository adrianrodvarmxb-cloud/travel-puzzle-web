import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { wranglerVars } from "../../site/lib/pages";
import { modoBorradores } from "./borradores";

import { expandirWrangler } from "@/site/lib/banderas";
describe("REQ-11008 lote 04: bandera de borradores a proveedores", () => {
  const vars = wranglerVars(expandirWrangler(readFileSync("wrangler.jsonc", "utf8")));

  // REQ-10714
  it("REQ-10714: PROVEEDORES_BORRADORES_ON está en \"true\" en wrangler.jsonc y el modo sigue siendo uno donde nada sale sin el PO", () => {
    expect(vars.PROVEEDORES_BORRADORES_ON).toBe("true");
    expect(modoBorradores(vars)).not.toBe("auto");
    expect(["manual", "whatsapp"]).toContain(modoBorradores(vars));
  });
});
