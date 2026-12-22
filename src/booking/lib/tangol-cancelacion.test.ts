// REQ-11725: la reserva de Tangol y su comprobante dicen el mismo plazo de cancelación que la ficha (gate REQ-10654: el más estricto).
// npx vitest run src/booking/lib/tangol-cancelacion.test.ts
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { TangolRates } from "@/tangol/lib/schemas";
import type { DetalleTour } from "@/acompanamiento/lib/detalle";
import { cancellationSummary, singleCancellation } from "@/ficha/lib/cancellation";
import { fichaEjemplo } from "@/ficha/lib/fixtures";
import { readBooking } from "@/ficha/lib/readers/booking";
import { TangolDateTimeBody } from "@/components/reserva/TangolSteps";
import { flowPage } from "./flow-page";
import { voucherDesdeReserva, voucherTangol } from "@/tangol/lib/voucher";
import { tangolSteps } from "./tangol-steps";
import { tangolDetailsModel } from "./tangol-details";

const rates = (hoursCancelation: number | null): TangolRates => ({
  tourId: 1, currency: "USD", discarded: 0,
  options: [{ code: "A", description: "Salida de mañana", startTime: "08:00", minRate: null, hoursBooking: 24, hoursCancelation, operationDaysRaw: null }],
  rates: [{ option: "A", currency: "USD", paxFrom: 1, paxTo: 10, rackAdult: 100, rackChild: 50, rackInfant: 0, validFrom: "2026-12-01", validTo: "2027-03-31" }],
  blackouts: [],
});
const query = { paso: "details", fecha: "2026-12-29", opcion: "A", adultos: "2", ninos: "0", bebes: "0" };
const reserva = (opcion: number | null, ficha: number | null) => {
  const tangol = tangolSteps({ rates: rates(opcion), today: "2026-12-22", now: new Date("2026-12-22T15:00:00Z"), months: 2, lang: "es", slug: "t", query, ages: null, fx: null, cancelHours: ficha });
  return { paso: tangol.options[0].hoursCancelation, datos: tangolDetailsModel({ tangol, lang: "es", slug: "t", query })!.summary.cancelHours };
};

describe("REQ-11725: un solo plazo de cancelación en la compra de Tangol", () => {
  // Los siete casos medidos en producción el 22-12-2026: horas de la opción y texto que da el proveedor.
  it.each([
    ["Kayak Perito Moreno", 24, "Gratis Hasta 7 Días Antes", 168],
    ["Big Ice", 24, "Gratis Hasta 7 Días Antes", 168],
    ["Minitrekking", 24, "Gratis Hasta 48hs Antes", 48],
    ["Astroturismo", 24, "Gratis Hasta 48hs Antes", 48],
    ["Cabalgata Cerro Frías", 48, "Gratis Hasta 3 Días Antes", 72],
    ["Glaciar Perito Moreno", 48, "Gratis Hasta 48hs Antes", 48],
    ["Balcón de Calafate 4x4", 48, "Gratis Hasta 48hs Antes", 48],
  ])("REQ-11725: %s dice el plazo de la ficha en opciones y en «tus datos»", (_n, opcion, texto, esperado) => {
    const ficha = singleCancellation({ structuredHours: [opcion], text: texto }).hours;
    expect(ficha).toBe(esperado);
    expect(reserva(opcion, ficha)).toEqual({ paso: esperado, datos: esperado });
  });

  it("REQ-11725: si la tarifa en vivo pide más anticipación que la ficha, gana la tarifa; sin ningún dato, no se promete plazo", () => {
    expect(reserva(96, 48).datos).toBe(96);
    expect(reserva(null, 48).datos).toBe(48);
    expect(reserva(null, null).datos).toBeNull();
    expect(reserva(0, null).datos).toBeNull();
  });

  it("REQ-11725: la pantalla de horarios escribe la misma frase que la ficha, en días desde 72 h, en los 6 idiomas", () => {
    for (const lang of ["es", "en", "pt", "fr", "de", "it"] as const) {
      const q = { paso: "date-time", fecha: "2026-12-29" };
      const read = readBooking(fichaEjemplo(), { path: "/destinos/ar/el-calafate/t", flags: { bookings: false, paidTours: false, directPurchase: false }, query: q });
      const flow = { unified: true, steps: ["date-time", "people", "details", "payment", "confirmation", "my-booking"], channel: "tangol-api", payment: "stripe-travelpuzzle", leadHours: 24 } as const;
      const tangol = tangolSteps({ rates: rates(24), today: "2026-12-22", now: new Date("2026-12-22T15:00:00Z"), months: 2, lang, slug: "t", query: q, ages: null, fx: null, cancelHours: 168 });
      const html = renderToStaticMarkup(createElement(TangolDateTimeBody, { page: { ...flowPage({ read, flow: { ...flow, steps: [...flow.steps] }, lang, slug: "t", query: q }), tangol }, lang }));
      expect(html).toContain(cancellationSummary(168, lang)!.replace("'", "&#x27;"));
      expect(html).not.toMatch(/\b(24|168) ?(h|Std)\b/);
    }
  });

  it("REQ-11725: la página de reserva pasa el plazo de la ficha a los pasos de Tangol", () => {
    expect(readFileSync("src/app/reservar/[slug]/page.tsx", "utf8")).toContain("cancelHours: f.cancellation?.hours ?? null");
  });

  it("REQ-11725: el comprobante dice el mismo plazo que se aceptó al reservar", () => {
    const base = {
      request: { ref: "SOL-1", tripTitle: "Kayak", optionName: null, date: "2027-01-15", time: "", hotel: "", language: "es", firstName: "Ana", adults: 1, children: 0, infants: 0 },
      input: { bookingReference: "SOL-1", languageCode: "ESP", modoTest: true, travellers: [], tour: { tourId: 1, optionCode: "A", optionName: "Regular", date: "2027-01-15", currency: 1 } } as never,
      made: null, bookingConfirmation: "TG-1", centavos: 1, marca: { logoUrl: "l", siteUrl: "s" },
    };
    const detalle: DetalleTour = { puntoEncuentro: null, mapsUrl: null, duracionMin: null, duracion: null, idiomas: null, queLlevar: [], horasCancelacion: 168, ciudad: null, pais: null, proveedor: "tangol", recogida: null };
    const con = voucherDesdeReserva({ ...base, tarifa: { startTime: "09:00", hoursCancelation: 24 }, detalle });
    expect(con.hoursCancelation).toBe(168);
    expect(voucherTangol(con).text).toContain("hasta 168 horas antes");
    expect(voucherDesdeReserva({ ...base, tarifa: { startTime: "09:00", hoursCancelation: 24 }, detalle: null }).hoursCancelation).toBe(24);
    expect(voucherDesdeReserva({ ...base, tarifa: null, detalle: null }).hoursCancelation).toBeNull();
  });
});
