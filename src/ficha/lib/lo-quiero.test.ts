import { describe, expect, it } from "vitest";
import { translations } from "@/lib/translations";
import { bookingCopy } from "@/tours/lib/booking-cta";
import { slotCopy } from "@/tours/lib/calendar-slot";
import { LO_QUIERO, SIGUE_FECHA, SIGUE_PERSONAS } from "./lo-quiero";
import { mobileBarView } from "./mobile-bar";
import type { FichaLang } from "./model";
import type { PanelView } from "./panel-view";
import { tangolReserveLink } from "./reserve-link";

const LANGS: FichaLang[] = ["es", "en", "pt", "fr", "de", "it"];

describe("REQ-11788: «Lo quiero» es el mismo texto en toda entrada a la compra", () => {
  it.each(LANGS)("REQ-11788: calendario, Tangol y barra de celular dicen lo mismo en %s", (lang) => {
    const cta = LO_QUIERO[lang];
    expect(translations[lang]["tours.bookNow"]).toBe(cta); // REQ-220
    expect(slotCopy(lang)).toMatchObject({ cta, sigue: SIGUE_PERSONAS[lang] });
    expect(bookingCopy(lang).barCta("calendar")).toBe(cta);
    const f = { provider: "tangol", externalRef: "48042", slug: "x", lang, booking: { mode: "request" as const, chargedBy: "travelpuzzle" as const, leadHours: 48 } };
    expect(tangolReserveLink(f, true)).toEqual({ href: "/reservar/x", label: cta, sigue: SIGUE_FECHA[lang] });
    for (const control of ["request-form", "purchase-box", "calendar"]) {
      expect(mobileBarView({ plan: { control }, price: null } as unknown as PanelView, lang)?.cta).toBe(cta);
    }
    // Sin compra en línea no se promete «Lo quiero»: el texto dice que atiende una persona.
    expect(mobileBarView({ plan: { control: "advisor" }, price: null } as unknown as PanelView, lang)?.cta).not.toBe(cta);
  });
});
