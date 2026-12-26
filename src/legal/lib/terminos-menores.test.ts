import { describe, it, expect } from "vitest";
import { TERMINOS } from "./terminos";
import { huella } from "./traducciones/huella";
import { EN } from "./traducciones/en";
import { PT } from "./traducciones/pt";
import { FR } from "./traducciones/fr";
import { DE } from "./traducciones/de";
import { IT } from "./traducciones/it";

const FRASE = "Este plazo de un año no aplica cuando se afecten derechos de menores de edad; en ese caso rige el plazo que señala la Ley Federal de Protección al Consumidor.";

describe("/terminos · plazo de reclamo y menores", () => {
  it("REQ-12428: el plazo de un año exceptúa los derechos de menores, en la misma cláusula", () => {
    expect(TERMINOS).toContain(`la compra haya sido completada. ${FRASE}`);
  });
  it("REQ-12428: las cinco traducciones dicen la excepción y salen del español vigente", () => {
    for (const [t, frase] of [[EN, /rights of minors/], [PT, /direitos de menores/], [FR, /droits de mineurs/], [DE, /Rechte Minderjähriger/], [IT, /diritti di minorenni/]] as const) {
      const s = JSON.stringify(t.terminos);
      expect(s).toMatch(frase);
      expect(s).toContain(huella(TERMINOS));
    }
  });
});
