import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

describe("REQ-12544: el sitio no promete horarios a la medida (plan por día apagado)", () => {
  it("REQ-12544: nosotros, contacto con Mila y blog solo prometen proponer tours", () => {
    const promesa = /horarios a tu medida|tours y horarios|propone visitas y horarios|tours and times|passeios e horários|visites et (des )?horaires|visites et horaires|Touren und (Uhr)?[Zz]eiten|tour e orari/i;
    for (const f of ["src/blog/lib/i18n.ts", "src/advisors/lib/copy.ts", "src/about/lib/content.ts"]) expect(readFileSync(f, "utf8").match(promesa)?.[0] ?? null, f).toBeNull();
  });
});
