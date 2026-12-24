import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { BookingPageView } from "@/app/reserva/[token]/BookingPageView";
import { holaflyPara } from "@/companions/lib/holafly";
import { siteFooterFromEnv } from "@/layout/lib/site-footer";
import { LanguageProvider } from "@/lib/language-context";

vi.mock("@/app/reserva/[token]/CancelBooking", () => ({ CancelBooking: () => null }));
vi.mock("@/components/layout/Navbar", () => ({ Navbar: () => null }));

const props = { token: "t", title: "Tour", firstName: "Ana", refNumber: "R1", status: "active", canCancel: false, canEdit: false, offline: false, days: 3, imageUrl: null, rows: [], when: null, people: "1", tourLang: null, maps: null, cal: null, wa: null, socials: [], site: siteFooterFromEnv({}) };

describe("Mi reserva", () => {
  it("REQ-12289: ofrece la eSIM de Holafly en una reserva activa, y nada sin ella", () => {
    const esim = holaflyPara("PE", "es")!;
    const render = (p: object) => renderToStaticMarkup(createElement(LanguageProvider, { initialLanguage: "es" } as never, createElement(BookingPageView, { ...props, ...p })));
    expect(render({ esim })).toContain(`href="${esim.url.replace(/&/g, "&amp;")}"`);
    expect(render({})).not.toContain("Holafly");
  });
});
