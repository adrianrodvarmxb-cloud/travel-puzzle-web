import { describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => {} }) }));
vi.mock("@/lib/language-context", () => ({ useLanguage: () => ({ language: "es", t: (k: string) => k }) }));

import { TourAvailabilityCalendar } from "./TourAvailabilityCalendar";

describe("REQ-10933: calendario de reserva", () => {
  it("REQ-10933: flechas de 44 px y días con 2 px de toque extra a cada lado, sin mover el diseño", () => {
    const h = renderToStaticMarkup(createElement(TourAvailabilityCalendar, { events: [], tourId: "t" }));
    expect(h.match(/class="-m-1 p-3 [^"]*"[^>]*aria-label="(Previous|Next) month"/g)).toHaveLength(2);
    expect(h).toMatch(/<button[^>]*class="[^"]*relative before:absolute before:inset-y-0 before:-inset-x-0\.5/);
  });
});
