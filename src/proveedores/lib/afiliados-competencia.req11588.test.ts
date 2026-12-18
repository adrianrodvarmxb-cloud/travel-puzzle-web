import { execSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import { ALTA_PROVEEDORES, permite } from "./publicacion";

// Archivos de src (sin pruebas) que enlazan a un dominio; los comentarios «como GetYourGuide» no cuentan.
function enlacesA(dominio: string): string[] {
  const out = execSync(`git grep -l -i "${dominio}" -- src ":!*.test.ts" || true`, { encoding: "utf8" });
  return out.split("\n").filter(Boolean);
}

describe("afiliados de competencia y feeds sin reserva propia", () => {
  it("REQ-11588: la cuenta de afiliado de GetYourGuide queda inactiva: ningún enlace a getyourguide.com en el sitio", () => {
    expect(enlacesA("getyourguide.com")).toEqual([]);
  });

  it("REQ-11589: buendía sin feed de afiliados: ningún enlace a buendia.travel fuera del directorio y sin alta de publicación", () => {
    expect(enlacesA("buendia.travel")).toEqual(["src/proveedores/lib/directorio.ts"]);
    expect(ALTA_PROVEEDORES.some((a) => a.id.includes("buendia"))).toBe(false);
    expect(permite("buendia-travel", "mostrar")).toBe(false);
  });
});
