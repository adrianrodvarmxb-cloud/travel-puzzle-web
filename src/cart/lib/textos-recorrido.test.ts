// REQ-11814, REQ-11815, REQ-11816: textos del recorrido del cliente (22-12-2026). npx vitest run src/cart/lib/textos-recorrido.test.ts
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SupportCard } from "@/components/booking/email-ui";
import * as faq from "@/help/lib/faq";
import { actionLabelIn, cartCopy } from "./copy";

const LANGS = ["es", "en", "pt", "fr", "it", "de"] as const;
const ASESOR = /asesor|advisor|assessor|conseiller|consulente|Berater/i;

describe("textos del recorrido", () => {
  it("REQ-11814: la ayuda y las tarjetas del carrito nombran a Mila, no a un asesor, en los 6 idiomas", () => {
    expect(JSON.stringify(faq)).not.toMatch(ASESOR);
    for (const l of LANGS) {
      const h = faq.helpCopy(l);
      expect(h.stillCta).toContain("Mila");
      expect(h.stillSub).toMatch(/Mila.*(IA|AI|KI)/);
      for (const t of [actionLabelIn("whatsapp", l), cartCopy(l).advisorQuotes]) { expect(t).toContain("Mila"); expect(t).not.toMatch(ASESOR); }
    }
    expect(faq.helpCopy("es").stillCta).toBe("Escribir a Mila");
  });

  it("REQ-11815: el carrito vacío dice cómo agregar, como «agrega desde su ficha», y no manda a una reserva", () => {
    expect(cartCopy("es").emptyLead).toBe("Elige una experiencia y agrégala desde su ficha. Aquí la verás por día, con su precio.");
    for (const l of LANGS) expect(cartCopy(l).emptyLead).not.toMatch(/reserva|booking|réservation|prenotazione|Buchung/i);
  });

  it("REQ-11816: la ayuda de la reserva con horario no lleva número de paso", () => {
    const h = renderToStaticMarkup(createElement(SupportCard, { wa: "https://wa.me/1", text: "x" }));
    expect(h).toContain("Soporte");
    expect(h).not.toMatch(/0\d — |undefined|NaN/);
    expect(renderToStaticMarkup(createElement(SupportCard, { n: 4, wa: "https://wa.me/1", text: "x" }))).toContain("04 — Soporte");
  });
});
