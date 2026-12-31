import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (f: string) => readFileSync(f, "utf8");

describe("REQ-11940: el botón principal es rojo de marca (REQ-11603, UX-02)", () => {
  it("REQ-11940: el token del botón principal es el rojo de marca", () => {
    const css = read("src/styles/design-system/colors.css");
    expect(css).toMatch(/--tp-cta:\s*#C12909/i);
    expect(css).toMatch(/--tp-cta-hover:\s*#A32207/i);
    expect(css).not.toContain("--tp-cta-blue");
  });
  it("REQ-11940: ningún botón principal queda relleno de azul", () => {
    for (const f of [
      "src/app/blog/[pilar]/page.tsx", "src/app/blog/error.tsx", "src/app/viajes/gracias/page.tsx",
      "src/app/mi-cuenta/reservas/[ref]/cancelar/page.tsx", "src/components/account/BookingList.tsx",
      "src/components/ui/Button.tsx",
    ]) {
      const src = read(f);
      expect(src, f).not.toMatch(/bg-\[#008DFF\] [^'"`]*text-white|rounded-full bg-\[#008DFF\]|bg-tp-blue-primary text-white/);
      expect(src, f).toContain("bg-tp-cta");
    }
  });
  it("REQ-11940: Mila va con contorno y en cookies los dos botones son iguales", () => {
    expect(read("src/components/ficha/blocks/MilaBlock.tsx")).not.toMatch(/bg-tp-cta/);
    const cookies = read("src/components/legal/CookiesAviso.tsx");
    expect(cookies).not.toContain("bg-primary");
  });
});
