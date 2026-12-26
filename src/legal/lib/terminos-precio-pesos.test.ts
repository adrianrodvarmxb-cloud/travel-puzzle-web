import { describe, it, expect } from "vitest";
import { TERMINOS } from "./terminos";
import { EN } from "./traducciones/en";
import { PT } from "./traducciones/pt";
import { FR } from "./traducciones/fr";
import { DE } from "./traducciones/de";
import { IT } from "./traducciones/it";
import { huella } from "./traducciones";

// Texto aprobado por el PO (tarjeta, 26-12-2026 01:31 UTC).
describe("/terminos · el importe en pesos es el precio final", () => {
  it("REQ-12404: el español dice que ya incluye los costos de conversión y de cobro, sin «tipo de cambio vigente»", () => {
    expect(TERMINOS).toContain("el importe en pesos es el precio final: ya incluye los costos de conversión y de cobro, y se muestra antes de pagar.");
    expect(TERMINOS).not.toContain("tipo de cambio vigente");
  });

  it("REQ-12404: las cinco traducciones lo dicen y siguen vigentes (misma huella)", () => {
    const frases = [
      [EN, "the amount in pesos is the final price"], [PT, "o valor em pesos é o preço final"], [FR, "le montant en pesos est le prix final"],
      [DE, "ist der Betrag in Pesos der Endpreis"], [IT, "l'importo in pesos è il prezzo finale"],
    ] as const;
    for (const [t, frase] of frases) {
      expect(t.terminos.texto).toContain(frase);
      expect(t.terminos.fuente).toBe(huella(TERMINOS));
    }
  });
});
