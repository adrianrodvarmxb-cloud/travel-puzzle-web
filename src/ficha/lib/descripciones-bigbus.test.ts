import { describe, it, expect } from "vitest";
import { descripcionPropiaHtml } from "./descripciones-propias";

const CODIGOS = ["BBT-US-M01-001", "BBT-GB-M01-010", "BBT-FR-M01-013", "BBT-IT-M01-014", "BBT-ES-M01-015", "BBT-AE-M01-024"];
const SIN_REEMBOLSO = /sin reembolso|no hay reembolso|no refund|non-refundable|sem reembolso|pas de remboursement|aucun remboursement|non remboursable|keine erstattung|nessun rimborso|non rimborsabil/i;

describe("REQ-12450: Big Bus no dice «sin reembolso» junto a «cancelación gratis 24 h»", () => {
  it("REQ-12450: ninguna descripción de Big Bus, en los 6 idiomas, niega el reembolso", () => {
    for (const code of CODIGOS)
      for (const lang of ["es", "en", "pt", "fr", "de", "it"] as const) {
        const html = descripcionPropiaHtml("propios", code, lang);
        expect(html, `${code} ${lang}`).toBeTruthy();
        expect([code, lang, html!.match(SIN_REEMBOLSO)?.[0] ?? null]).toEqual([code, lang, null]);
      }
  });
});
