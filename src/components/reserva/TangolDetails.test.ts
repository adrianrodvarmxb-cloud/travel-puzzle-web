// REQ-10962: cuerpo «tus datos» de Tangol en la página del paso de reserva. npx vitest run src/components/reserva/TangolDetails.test.ts
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { fichaEjemplo } from "@/ficha/lib/fixtures";
import { readBooking } from "@/ficha/lib/readers/booking";
import type { TangolRates } from "@/tangol/lib/schemas";
import { flowPage, type FlowPageModel } from "@/booking/lib/flow-page";
import type { FlowPlan } from "@/booking/lib/flow";
import { tangolSteps } from "@/booking/lib/tangol-steps";
import { tangolDetailsModel } from "@/booking/lib/tangol-details";
import { TangolDetailsBody } from "./TangolDetails";
import { SessionProvider } from "next-auth/react";
import type { ReactElement } from "react";

// REQ-11075: el paso «tus datos» ya exige sesión (con NEXT_PUBLIC_BOOKING_LOGIN_REQUIRED, como en el CI y producción);
// estas pruebas pintan el formulario de un cliente que ya entró. El bloque sin sesión se prueba en LoginToBook.test.ts.
const SESION = { user: { email: "ana@correo.com" }, expires: "2099-01-01T00:00:00.000Z" } as unknown as import("next-auth").Session;
const r = (el: ReactElement) => renderToStaticMarkup(createElement(SessionProvider, { session: SESION, children: el }));
const rates: TangolRates = {
  tourId: 2490, currency: "USD", discarded: 0,
  options: [
    { code: "A", description: "Salida de mañana", startTime: "08:00", minRate: null, hoursBooking: 24, hoursCancelation: 48, operationDaysRaw: null },
    { code: "H", description: "Con traslado desde hotel", startTime: "07:00", minRate: null, hoursBooking: 24, hoursCancelation: 48, operationDaysRaw: null },
  ],
  rates: [
    { option: "A", currency: "USD", paxFrom: 1, paxTo: 10, rackAdult: 100, rackChild: 50, rackInfant: 0, validFrom: "2026-12-01", validTo: "2027-03-31" },
    { option: "H", currency: "USD", paxFrom: 1, paxTo: 10, rackAdult: 130, rackChild: 65, rackInfant: 0, validFrom: "2026-12-01", validTo: "2027-03-31" },
  ],
  blackouts: [],
};
const flags = { bookings: false, paidTours: false, directPurchase: false };
const flow: FlowPlan = { unified: true, steps: ["date-time", "people", "details", "payment", "confirmation", "my-booking"], channel: "tangol-api", payment: "stripe-travelpuzzle", leadHours: 24 };
const now = new Date("2026-11-28T15:00:00Z");

const FX = { USD: 18.5, EUR: 21, date: "2026-12-11" };

/** Sin `fx` (Banxico caído) el resumen se queda en la moneda del proveedor, como antes de REQ-11324. */
function pagina(query: Record<string, string>, lang: "es" | "en" = "es", fx: typeof FX | null = null, allowedAge: { min: number | null; max: number | null } | null = null): FlowPageModel {
  const read = readBooking(fichaEjemplo(), { path: "/destinos/argentina/el-calafate/tour-ejemplo", flags, query });
  const page = flowPage({ read, flow, lang, slug: "tour-ejemplo", query });
  const tangol = tangolSteps({ rates, today: "2026-11-28", now, months: 2, lang, slug: "tour-ejemplo", query, ages: { childFrom: 3, childTo: 11 }, allowedAge, fx });
  return { ...page, tangol, tangolDetails: tangolDetailsModel({ tangol, lang, slug: "tour-ejemplo", query }) };
}

const q = { paso: "details", fecha: "2026-12-02", opcion: "A", adultos: "2", ninos: "1", bebes: "0" };

describe("REQ-10962: cuerpo «tus datos» de Tangol", () => {
  it("REQ-10962: formulario POST a /api/tangol/compra con lo de la URL oculto, titular, una fila por viajero (la del niño con su edad), hotel opcional, comentarios, leyenda G9 con liga al aviso y botón a pago; sin casilla de consentimiento", () => {
    const out = r(createElement(TangolDetailsBody, { page: pagina(q), lang: "es" }));
    expect(out).toContain('method="post"');
    expect(out).toContain('action="/api/tangol/compra"');
    for (const [k, v] of [["slug", "tour-ejemplo"], ["fecha", "2026-12-02"], ["opcion", "A"], ["adultos", "2"], ["ninos", "1"], ["bebes", "0"], ["idioma", "es"]]) {
      expect(out).toContain(`type="hidden" name="${k}" value="${v}"`);
    }
    for (const n of ["nombre", "apellido", "correo", "telefono"]) expect(out).toContain(`name="${n}"`);
    expect(out).toContain('name="viajero_0_tipo" value="adult"');
    expect(out).toContain('name="viajero_1_tipo" value="adult"');
    expect(out).toContain('name="viajero_2_tipo" value="child"');
    expect(out).toContain('name="viajero_2_edad"');
    expect(out).toContain('name="viajero_1_nacimiento"'); // REQ-11769
    expect(out).toContain("3 a 11");
    expect(out).not.toContain('name="viajero_0_edad"');
    expect(out).toContain('name="hotel"');
    expect(out).not.toMatch(/<input[^>]*required[^>]*name="hotel"/);
    expect(out).toContain('name="comentarios"');
    expect(out).toContain('data-aviso-datos=""');
    expect(out).toContain("Tangol Tours, en Uruguay y Argentina");
    expect(out).toContain('href="/privacidad"');
    // G9 = B sigue: sin casilla de consentimiento. REQ-11410: la única casilla es la del tutor, porque viaja una niña.
    expect(out.match(/type="checkbox"/g)).toHaveLength(1);
    expect(out).toMatch(/<input type="checkbox" required=""[^>]*name="tutor"/);
    expect(out).toContain('type="submit"');
    expect(out).toContain("Continuar al pago");
    expect(out).not.toMatch(/neto|comisi|utilidad|euro/i);
  });

  it("REQ-10962: resumen con fecha, horario, opción, personas, total con tarifa pública, operador y política de la opción", () => {
    const out = r(createElement(TangolDetailsBody, { page: pagina(q), lang: "es" }));
    expect(out).toContain('data-resumen-reserva=""');
    expect(out).toContain("miércoles 2 de diciembre de 2026 · 08:00"); // REQ-11748
    expect(out).toContain("08:00");
    expect(out).toContain("Salida de mañana");
    expect(out).toContain('data-total="250"');
    expect(out).toContain("USD 250");
    expect(out).toContain("Opera: Tangol Tours");
    expect(out).toContain("48 h");
  });

  it("REQ-10964: el formulario manda el total que vio el cliente (campo oculto `total`) para re-cotizar antes de cobrar (G10 = A)", () => {
    const out = r(createElement(TangolDetailsBody, { page: pagina(q), lang: "es" }));
    expect(out).toContain('type="hidden" name="total" value="250"');
  });

  it("REQ-10962: con recogida en hotel, el campo hotel es obligatorio", () => {
    const out = r(createElement(TangolDetailsBody, { page: pagina({ ...q, opcion: "H" }), lang: "es" }));
    expect(out).toMatch(/<input[^>]*required[^>]*name="hotel"/);
  });

  it("REQ-10962: `?error=disabled` muestra el aviso de que el pago en línea aún no está y el enlace de regreso a personas; en inglés en inglés", () => {
    const out = r(createElement(TangolDetailsBody, { page: pagina({ ...q, error: "disabled" }, "en"), lang: "en" }));
    expect(out).toContain('data-error="disabled"');
    expect(out).toContain("not available yet");
    expect(out).toContain('href="/reservar/tour-ejemplo?paso=people&amp;fecha=2026-12-02&amp;opcion=A&amp;adultos=2&amp;ninos=1&amp;bebes=0"');
  });

  it("REQ-10962: sin modelo (fecha u opción que ya no se ofrece) no pide datos: manda de vuelta a elegir", () => {
    const out = r(createElement(TangolDetailsBody, { page: pagina({ ...q, opcion: "ZZ" }), lang: "es" }));
    expect(out).not.toContain('method="post"');
    expect(out).toContain("paso=date-time");
  });
});

describe("REQ-11324: el resumen de «tus datos» en pesos finales (REQ-11211, opción A)", () => {
  it("REQ-11324: con tipo de cambio el resumen dice MXN $4,764 (250 USD × 18.5 × 1.03, hacia arriba) y la leyenda; el campo oculto `total` sigue en USD para re-cotizar", () => {
    const out = r(createElement(TangolDetailsBody, { page: pagina(q, "es", FX), lang: "es" }));
    expect(out).toContain('type="hidden" name="total" value="250"');
    expect(out).toContain('data-total="250"');
    expect(out).toContain("MXN $4,764");
    expect(out).toContain("MXN $3,811");
    expect(out).toContain("Precio final en pesos");
    expect(out).not.toContain("USD 250");
    const en = r(createElement(TangolDetailsBody, { page: pagina(q, "en", FX), lang: "en" }));
    expect(en).toContain("MXN $4,764");
    expect(en).toContain("Final price in Mexican pesos");
  });
  it("REQ-11619: antes de pagar dice que se cobra en pesos mexicanos; sin precio final en pesos no lo dice", () => {
    expect(r(createElement(TangolDetailsBody, { page: pagina(q, "es", FX), lang: "es" }))).toContain("Se cobra en pesos mexicanos (MXN)");
    expect(r(createElement(TangolDetailsBody, { page: pagina(q, "en", FX), lang: "en" }))).toContain("Charged in Mexican pesos (MXN)");
    expect(r(createElement(TangolDetailsBody, { page: pagina(q, "es"), lang: "es" }))).not.toContain("Se cobra en pesos mexicanos");
  });
});

describe("REQ-11410: casilla del padre, madre o tutor en «tus datos»", () => {
  it("REQ-11410: con un niño sale obligatoria con el texto del PO; solo adultos, no sale ninguna casilla", () => {
    const con = r(createElement(TangolDetailsBody, { page: pagina(q), lang: "es" }));
    expect(con).toContain('data-confirma-tutor=""');
    expect(con).toContain("Confirmo que soy padre, madre o tutor del menor, o que tengo su autorización, y que lo acompañará un adulto.");
    const sin = r(createElement(TangolDetailsBody, { page: pagina({ ...q, ninos: "0" }), lang: "es" }));
    expect(sin).not.toContain('type="checkbox"');
  });

  it("REQ-11775: la fecha de nacimiento dice la edad permitida junto al campo y no acepta una fuera de ella (UX-16, UX-26); sin límite queda como estaba", () => {
    const con = r(createElement(TangolDetailsBody, { page: pagina({ ...q, ninos: "0" }, "es", null, { min: 18, max: 50 }), lang: "es" }));
    expect(con.match(/data-edad-permitida=""[^>]*>No admite menores de 18 ni mayores de 50 años\./g)).toHaveLength(2);
    expect(con).toContain('min="1975-12-03" max="2008-12-02"');
    const sin = r(createElement(TangolDetailsBody, { page: pagina(q), lang: "es" }));
    expect(sin).not.toContain("data-edad-permitida");
    expect(sin).toContain('min="1900-01-01"');
  });
});
