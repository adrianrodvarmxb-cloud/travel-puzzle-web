// REQ-10959: cuerpos «fecha y horario» y «personas» de Tangol en la página del paso de reserva. npx vitest run src/components/reserva/TangolSteps.test.ts
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { fichaEjemplo } from "@/ficha/lib/fixtures";
import { readBooking } from "@/ficha/lib/readers/booking";
import type { TangolRates } from "@/tangol/lib/schemas";
import { flowPage, type FlowPageModel } from "@/booking/lib/flow-page";
import type { FlowPlan } from "@/booking/lib/flow";
import { tangolSteps } from "@/booking/lib/tangol-steps";
import { TangolDateTimeBody, TangolPeopleBody } from "./TangolSteps";

const r = renderToStaticMarkup;
const rates: TangolRates = {
  tourId: 2490, currency: "USD", discarded: 0,
  options: [
    { code: "A", description: "Salida de mañana", startTime: "08:00", minRate: null, hoursBooking: 24, hoursCancelation: 48, operationDaysRaw: null },
    { code: "B", description: "Salida de tarde", startTime: "14:00", minRate: null, hoursBooking: 24, hoursCancelation: 48, operationDaysRaw: null },
  ],
  rates: [
    { option: "A", currency: "USD", paxFrom: 1, paxTo: 10, rackAdult: 100, rackChild: 50, rackInfant: 0, validFrom: "2026-12-01", validTo: "2027-03-31" },
    { option: "B", currency: "USD", paxFrom: 1, paxTo: 10, rackAdult: 120, rackChild: null, rackInfant: null, validFrom: "2026-12-01", validTo: "2027-03-31" },
  ],
  blackouts: [],
};
const flags = { bookings: false, paidTours: false, directPurchase: false };
const flow: FlowPlan = { unified: true, steps: ["date-time", "people", "details", "payment", "confirmation", "my-booking"], channel: "tangol-api", payment: "stripe-travelpuzzle", leadHours: 24 };
const now = new Date("2026-11-28T15:00:00Z");

const FX = { USD: 18.5, EUR: 21, date: "2026-12-11" };

/** Sin `fx` (Banxico caído) los precios se quedan en la moneda del proveedor, como antes de REQ-11324. */
function pagina(query: Record<string, string>, fx: typeof FX | null = null): FlowPageModel {
  const read = readBooking(fichaEjemplo(), { path: "/destinos/argentina/el-calafate/tour-ejemplo", flags, query });
  const page = flowPage({ read, flow, lang: "es", slug: "tour-ejemplo", query });
  const tangol = tangolSteps({ rates, today: "2026-11-28", now, months: 2, lang: "es", slug: "tour-ejemplo", query, ages: { childFrom: 3, childTo: 11, infantFrom: 0, infantTo: 2 }, fx });
  return { ...page, tangol };
}

describe("REQ-10959: cuerpos de Tangol en la página de reserva", () => {
  it("REQ-11748: la fecha se lee completa en fecha y horario y en personas, y el calendario no va sobre blanco", () => {
    const q = { fecha: "2026-12-02", opcion: "A", adultos: "2" };
    const con = r(createElement(TangolDateTimeBody, { page: pagina({ fecha: "2026-12-02" }), lang: "es" }));
    expect(con).toContain("Horarios del miércoles 2 de diciembre de 2026");
    expect(con).toMatch(/data-calendario="true" class="[^"]*bg-\[#121D45\][^"]*text-white"/);
    expect(r(createElement(TangolPeopleBody, { page: pagina(q), lang: "es" }))).toContain("miércoles 2 de diciembre de 2026 · 08:00");
    expect(r(createElement(TangolPeopleBody, { page: pagina(q), lang: "en" }))).toContain("Wednesday, December 2, 2026 · 08:00");
  });

  it("REQ-10959: fecha y horario: los días ofrecidos enlazan con su fecha; con fecha elegida salen las opciones con horario, precio público y enlace a personas", () => {
    const sin = r(createElement(TangolDateTimeBody, { page: pagina({}), lang: "es" }));
    expect(sin).toContain('href="/reservar/tour-ejemplo?paso=date-time&amp;adultos=1&amp;ninos=0&amp;bebes=0&amp;fecha=2026-12-02"');
    expect(sin).not.toContain("data-opcion");

    const con = r(createElement(TangolDateTimeBody, { page: pagina({ fecha: "2026-12-02" }), lang: "es" }));
    expect(con).toContain('data-elegido="true"');
    expect(con).toContain('data-opcion="A"');
    expect(con).toContain("Salida de mañana");
    expect(con).toContain("08:00");
    expect(con).toContain("USD 100");
    expect(con).toContain('href="/reservar/tour-ejemplo?paso=people&amp;fecha=2026-12-02&amp;opcion=A&amp;adultos=1&amp;ninos=0&amp;bebes=0"');
    expect(con).not.toMatch(/neto|comisi|utilidad/i);
  });

  it("REQ-10959: personas: formulario GET con adultos, niños (con edades) y bebés; total con la tarifa pública y enlace a «tus datos»", () => {
    const out = r(createElement(TangolPeopleBody, { page: pagina({ fecha: "2026-12-02", opcion: "A", adultos: "2", ninos: "1", bebes: "0" }), lang: "es" }));
    expect(out).toContain('method="get"');
    expect(out).toContain('name="adultos"');
    expect(out).toContain('name="ninos"');
    expect(out).toContain("3 a 11");
    expect(out).toContain('name="bebes"');
    expect(out).toContain('data-total="250"');
    expect(out).toContain("USD 250");
    expect(out).toContain('data-siguiente="" href="/reservar/tour-ejemplo?paso=details&amp;fecha=2026-12-02&amp;opcion=A&amp;adultos=2&amp;ninos=1&amp;bebes=0"');
    expect(out).not.toMatch(/neto|comisi|utilidad|tarjeta|card number/i);
  });

  it("REQ-10959: sin cotización válida no hay enlace a seguir y se dice el motivo; sin fecha u opción manda de vuelta a elegir fecha", () => {
    const ninos = r(createElement(TangolPeopleBody, { page: pagina({ fecha: "2026-12-02", opcion: "B", adultos: "2", ninos: "1" }), lang: "es" }));
    expect(ninos).not.toContain("data-siguiente");
    expect(ninos).toContain('data-motivo="no-children"');
    expect(ninos).not.toContain('name="ninos"'); // la opción B no admite niños: ni se ofrece el campo

    const sinFecha = r(createElement(TangolPeopleBody, { page: pagina({}), lang: "es" }));
    expect(sinFecha).not.toContain('method="get"');
    expect(sinFecha).toContain('href="/reservar/tour-ejemplo?paso=date-time&amp;adultos=1&amp;ninos=0&amp;bebes=0"');
  });

  it("REQ-10959: sin datos de Tangol en la página los cuerpos no pintan nada (la ruta cae al asesor)", () => {
    const page = { ...pagina({}), tangol: null };
    expect(r(createElement(TangolDateTimeBody, { page, lang: "es" }))).toBe("");
    expect(r(createElement(TangolPeopleBody, { page, lang: "es" }))).toBe("");
  });
});

describe("REQ-11324: con tipo de cambio, los pasos de Tangol muestran pesos finales con el 3 % (REQ-11211, opción A)", () => {
  it("REQ-11324: fecha y horario: el día y la opción van en pesos finales («MXN $1,906» por 100 USD a 18.5), sin «USD» a la vista", () => {
    const con = r(createElement(TangolDateTimeBody, { page: pagina({ fecha: "2026-12-02" }, FX), lang: "es" }));
    expect(con).toContain("MXN $1,906 por adulto");
    expect(con).toContain("MXN $2,287 por adulto");
    expect(con).not.toContain("USD 100");
    expect(con).not.toContain("USD 120");
  });

  it("REQ-11324: personas: las líneas, el total y la leyenda en pesos finales; el total oculto que viaja al cobro sigue en USD (250)", () => {
    const out = r(createElement(TangolPeopleBody, { page: pagina({ fecha: "2026-12-02", opcion: "A", adultos: "2", ninos: "1", bebes: "0" }, FX), lang: "es" }));
    expect(out).toContain('data-total="250"');
    expect(out).toContain('data-total-mxn="MXN $4,764"');
    expect(out).toContain("MXN $3,811");
    expect(out).toContain("MXN $953");
    expect(out).toContain("MXN $4,764");
    expect(out).toContain("Precio final en pesos");
    expect(out).not.toContain("USD 250");
  });

  it("REQ-10646: personas: los bebés también dicen su rango de edad («0 a 2 años»), como los niños", () => {
    const out = r(createElement(TangolPeopleBody, { page: pagina({ fecha: "2026-12-02", opcion: "A", adultos: "1", ninos: "0", bebes: "0" }), lang: "es" }));
    expect(out).toContain("0 a 2 años");
    expect(out).toContain("3 a 11 años");
  });

  it("REQ-11458: personas: bajo el total va «Equivale a $250 USD · Precio final en pesos», como en la ficha", () => {
    const out = r(createElement(TangolPeopleBody, { page: pagina({ fecha: "2026-12-02", opcion: "A", adultos: "2", ninos: "1", bebes: "0" }, FX), lang: "es" }));
    expect(out).toContain("Equivale a $250 USD · Precio final en pesos");
  });

  it("REQ-11749: «Continuar» mide 48 px de alto y ocupa el ancho en celular", () => {
    const out = r(createElement(TangolPeopleBody, { page: pagina({ fecha: "2026-12-02", opcion: "A", adultos: "2", ninos: "0", bebes: "0" }), lang: "es" }));
    expect(out).toMatch(/data-siguiente="" href="[^"]+" class="[^"]*min-h-12 w-full/);
  });
});

describe("REQ-11775: edad permitida en el paso «personas»", () => {
  it("REQ-11775: la regla va junto a «Adultos»; sin selector de niños ni bebés, y con uno en el enlace hay salida solo con adultos", () => {
    const query = { fecha: "2026-12-02", opcion: "A", adultos: "1", ninos: "1", bebes: "0" };
    const p = pagina(query);
    const page = { ...p, tangol: tangolSteps({ rates, today: "2026-11-28", now, months: 2, lang: "es", slug: "tour-ejemplo", query, ages: null, allowedAge: { min: 18, max: 50 }, fx: null }) };
    const out = r(createElement(TangolPeopleBody, { page, lang: "es" }));
    expect(out).toMatch(/Adultos<\/span><span[^>]*>18 a 50 años/);
    expect(out).toContain("No admite menores de 18 ni mayores de 50 años.");
    expect(out).toContain('aria-label="Agregar uno: Adultos"');
    expect(out).not.toMatch(/name="(ninos|bebes)"/);
    expect(out).not.toContain("data-siguiente");
    expect(out).toContain("Continuar solo con adultos");
  });
  it("REQ-11775: de 8 a 65 años con niños: «8 a 11 años» en Niños y «12 a 65 años» en Adultos; nunca «desde 8 años» como adulto", () => {
    const query = { fecha: "2026-12-02", opcion: "A", adultos: "1", ninos: "0", bebes: "0" };
    const p = pagina(query);
    const con = (max: number | null) => r(createElement(TangolPeopleBody, { page: { ...p, tangol: tangolSteps({ rates, today: "2026-11-28", now, months: 2, lang: "es", slug: "tour-ejemplo", query, ages: { childFrom: 8, childTo: 11 }, allowedAge: { min: 8, max }, fx: null }) }, lang: "es" }));
    expect(con(65)).toContain("8 a 11 años");
    expect(con(65)).toMatch(/Adultos<\/span><span[^>]*>12 a 65 años/);
    expect(con(null)).toMatch(/Adultos<\/span><span[^>]*>desde 12 años/);
    expect(con(null)).toContain("No admite menores de 8 años.");
  });
});

describe("REQ-12363: el siguiente paso se ve en celular", () => {
  it("REQ-12363: con fecha elegida, los horarios van marcados para que la página baje hasta ellos", () => {
    expect(r(createElement(TangolDateTimeBody, { page: pagina({ fecha: "2026-12-02" }), lang: "es" }))).toContain('data-horarios=""');
    expect(r(createElement(TangolDateTimeBody, { page: pagina({}), lang: "es" }))).not.toContain("data-horarios");
  });
  it("REQ-12363: en personas, el total y «Continuar» van en una barra pegada abajo en celular", () => {
    const html = r(createElement(TangolPeopleBody, { page: pagina({ fecha: "2026-12-02", opcion: "A", adultos: "2" }), lang: "es" }));
    const barra = html.slice(html.indexOf('data-barra-continuar'));
    expect(html).toMatch(/data-barra-continuar="" class="[^"]*max-sm:sticky max-sm:bottom-0/);
    expect(barra).toContain("data-siguiente");
    expect(barra).toContain("USD 200");
  });
});
