import { describe, it, expect } from "vitest";
import { descripcionPropiaHtml } from "./descripciones-propias";

const CODIGOS = ["BBT-US-M01-001", "BBT-GB-M01-010", "BBT-FR-M01-013", "BBT-IT-M01-014", "BBT-ES-M01-015", "BBT-AE-M01-024"];
// El plazo y lo que no regresa, juntos: nunca un «sin reembolso» suelto junto a «cancelación gratis».
const PLAZO = {
  es: "24 horas antes de la fecha elegida; después no hay reembolso", en: "24 hours before your chosen date; after that there is no refund",
  pt: "24 horas antes da data escolhida; depois não há reembolso", fr: "24 h avant la date choisie ; ensuite, pas de remboursement",
  de: "24 Stunden vor dem gewählten Datum; danach keine Erstattung", it: "24 ore prima della data scelta; poi nessun rimborso",
} as const;

describe("REQ-12450: Big Bus dice un solo plazo de reembolso, igual que la ficha", () => {
  it("REQ-12450: cada ficha, en los 6 idiomas, dice hasta cuándo se devuelve y que después no, una sola vez", () => {
    for (const code of CODIGOS)
      for (const lang of ["es", "en", "pt", "fr", "de", "it"] as const) {
        const html = descripcionPropiaHtml("propios", code, lang)!;
        expect([code, lang, html.split(PLAZO[lang]).length - 1]).toEqual([code, lang, 1]);
        expect(html, `${code} ${lang}`).not.toMatch(/<li>(Sin reembolso|No refund|Sem reembolso|Pas de remboursement|Keine Erstattung|Nessun rimborso)/);
      }
  });
});
