import { describe, expect, it } from "vitest";
import { TERMINOS } from "./terminos";
import { CONDICIONES_PRESTADORES } from "./prestadores";
import { traduccionesViejas } from "./traducciones";
import { EN } from "./traducciones/en";
import { PT } from "./traducciones/pt";
import { FR } from "./traducciones/fr";
import { DE } from "./traducciones/de";
import { IT } from "./traducciones/it";

// REQ-12456: /terminos dice cuándo y cuánto se devuelve al cancelar.
const seccion = TERMINOS.split("## Cuándo y cuánto se devuelve\n")[1]?.split("\n## ")[0] ?? "";

describe("REQ-12456: reembolsos en los términos del cliente", () => {
  it("REQ-12456: cuánto es lo que marca la política de la ficha (LFPC art. 7), no un monto a discreción", () => {
    expect(seccion).toContain("según la política de cancelación publicada en la ficha al momento de reservar");
    expect(seccion).toContain("con comprobante");
  });
  it("REQ-12456: cuándo: al reintegrarlo el prestador (hasta 45 días naturales) y luego máximo 5 días naturales", () => {
    expect(seccion).toContain("una vez que este lo reintegre");
    expect(seccion).toContain("45 días naturales");
    expect(seccion).toContain("máximo de 5 días naturales");
    expect(seccion).toContain("de 5 a 10 días hábiles");
  });
  it("REQ-12456: la retención sin cobro y el plazo de cinco días hábiles no esperan al prestador", () => {
    expect(seccion).toContain("se libera sin esperar al prestador");
    expect(seccion).toMatch(/cinco días hábiles[^\n]*sin esperar al prestador/);
  });
  it("REQ-12456: el operador de circuitos en Asia dice su plazo firmado (v6, cl. 4.7 y 10.3)", () => {
    const fc = CONDICIONES_PRESTADORES.find((c) => c.providerIds.includes("fantastica-china"))!;
    expect(fc.texto).toContain("45 días naturales");
    expect(fc.texto).toContain("15");
  });
  it("REQ-12456: las 5 traducciones de Términos están al día", () => {
    const viejas = traduccionesViejas({ terminos: TERMINOS, privacidad: "", cookies: "" }, { en: EN, pt: PT, fr: FR, de: DE, it: IT });
    expect(viejas.filter((v) => v.includes("terminos"))).toEqual([]);
  });
});
