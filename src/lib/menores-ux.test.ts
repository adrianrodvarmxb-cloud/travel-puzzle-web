import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { seccionesCopy } from "@/destinations/lib/secciones-copy";
import { es } from "@/lib/translations/es";

const src = (f: string) => readFileSync(f, "utf8");

describe("REQ-12463 y REQ-12464 menores de la auditoría premium 23-12", () => {
  it("REQ-12463: la ciudad explica que el total del título incluye los circuitos que van aparte", () => {
    for (const l of ["es", "en", "pt", "fr", "de", "it"]) expect(seccionesCopy(l).incluyeCircuitos(164, 18)).toMatch(/164.*18|18.*164/);
    expect(src("src/app/destinos/[pais]/[ciudad]/page.tsx")).toContain("incluyeCircuitos(tours.length, partes.circuitos.length)");
  });
  it("REQ-12464: /tours no muestra «Última actualización» (oculta, reversible) y «Todos los países» va en minúsculas", () => {
    expect(src("src/components/tours/ToursHeader.tsx")).toContain("MOSTRAR_ULTIMA_ACTUALIZACION = false");
    expect((es as Record<string, string>)["tours.filters.allCountries"]).toBe("Todos los países");
  });
});
