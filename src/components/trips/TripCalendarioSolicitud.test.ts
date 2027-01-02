// REQ-11147: en la ficha del viaje, un clic en un día del calendario llena la fecha de la solicitud (PO, video del 6-12-2026:
// «cuando le di clic en el calendario no hace nada; se debe poder seleccionar la fecha desde el calendario»).
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { calendarView } from "@/tours/lib/calendar-view";
import { availabilityFromRanges, buildCalendar } from "@/tours/lib/provider-availability";
import { ProviderDateCalendar } from "@/components/tours/one/ProviderDateCalendar";

const vista = calendarView(
  buildCalendar(
    availabilityFromRanges({ currency: "USD", blackouts: [], rates: [{ option: "A", validFrom: "2026-12-01", validTo: "2027-01-31", rackAdult: 32, currency: "USD" }] }),
    { today: "2026-12-06", months: 2, currency: "USD" },
  )!,
  "es",
);

describe("REQ-11147: días del calendario que se pueden elegir", () => {
  it("REQ-11147: con onSelect, cada día ofrecido es un botón con su fecha y el elegido queda marcado", () => {
    const html = renderToStaticMarkup(createElement(ProviderDateCalendar, { view: vista, onSelect: () => {}, selected: "2026-12-17" }));
    expect(html).toMatch(/<button[^>]*data-fecha="2026-12-18"/);
    expect(html).toMatch(/<button[^>]*data-elegido="true"[^>]*data-fecha="2026-12-17"|<button[^>]*data-fecha="2026-12-17"[^>]*data-elegido="true"/);
  });
  it("REQ-11147: sin onSelect ni selectHref, los días siguen siendo informativos (como hoy)", () => {
    const html = renderToStaticMarkup(createElement(ProviderDateCalendar, { view: vista }));
    expect(html).not.toContain("<button type=\"button\" data-fecha");
    expect(html).not.toContain("data-fecha=");
  });
});

describe("REQ-10926: calendario de la ficha con días elegibles", () => {
  it("REQ-10926: un día con precio es un botón que dice fecha y precio; un día sin salida no se puede elegir", () => {
    const html = renderToStaticMarkup(createElement(ProviderDateCalendar, { view: vista, onSelect: () => {} }));
    const dia = html.match(/<button[^>]*data-fecha="2026-12-18"[\s\S]*?<\/button>/)![0];
    expect(dia).toContain("diciembre 2026");
    expect(dia).toMatch(/USD 32/);
    expect(html).not.toMatch(/<button[^>]*data-ofrecido="false"/);
    expect(html).toContain('data-ofrecido="false"');
  });
});
