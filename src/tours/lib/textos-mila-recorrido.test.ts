// REQ-11873: el recorrido del cliente nombra a Mila o al WhatsApp, nunca a «un asesor». npx vitest run src/tours/lib/textos-mila-recorrido.test.ts
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { advisorCopy } from "@/advisors/lib/copy";
import { bookingCopy } from "./booking-cta";

const FUENTES = [
  "src/advisors/lib/copy.ts", "src/booking/lib/flow-page.ts", "src/booking/lib/tangol-details.ts", "src/components/reserva/TangolSteps.tsx",
  "src/components/reviews/ReviewForm.tsx", "src/ficha/lib/agent-view.ts", "src/ficha/lib/mobile-bar.ts", "src/ficha/lib/descripciones-propias.ts", "src/tangol/lib/partidos.ts", "src/home/lib/copy.ts", "src/i18n/lib/copy.ts",
  "src/payments/lib/email.ts", "src/site/lib/pages.ts", "src/tours/lib/booking-cta.ts", "src/tours/lib/catalog-name.ts",
  "src/trips/lib/copy.ts", "src/trips/lib/cross-sell-copy.ts", "src/trips/lib/request-email.ts",
];
const ASESOR = /\b(un|tu|El) asesor\b|asesores (de viaje|con)|\b(an?|your|The) (travel )?advisors?\b|assessor|consultor (de viagem|responde|da Travel|confirma|faz)|\b(un|votre) conseiller\b|(Ein|Ihr|Dein|einem|Travel-Puzzle-)\s?Berater\b|\b(un|tuo) consulente\b/i;

/** Solo el texto que ve el cliente: sin comentarios. */
const visible = (f: string) => readFileSync(f, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "");

describe("REQ-11873: el recorrido ya no promete un asesor", () => {
  it.each(FUENTES)("REQ-11873: %s no dice «un asesor» en ningún idioma", (f) => {
    expect(visible(f).match(ASESOR)?.[0]).toBeUndefined();
  });

  it("REQ-11873: /asesores presenta a Mila como asistente con IA y no promete a qué hora escribe una persona", () => {
    for (const [l, ia] of [["es", "inteligencia artificial"], ["en", "AI"]] as const) {
      const c = advisorCopy(l);
      expect(c.h1).toContain("Mila");
      expect(c.lead).toContain(ia);
      expect(c.wa.cta).toContain("Mila");
      expect(c.form.sentText).not.toMatch(/\d:\d\d/);
    }
  });

  it("REQ-11873: el respaldo sin Mila (FREETOUR sin autorización) dice WhatsApp, no Mila ni asesor", () => {
    for (const l of ["es", "en", "pt", "fr", "de", "it"]) {
      const c = bookingCopy(l);
      for (const t of [c.advisorTitle, c.advisorCta, c.barCta("advisor")]) { expect(t).toContain("WhatsApp"); expect(t).not.toContain("Mila"); }
    }
  });
});
