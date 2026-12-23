// REQ-10958: componentes de la página del paso de reserva único. npx vitest run src/components/reserva/FlowStepper.test.ts
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { fichaEjemplo } from "@/ficha/lib/fixtures";
import { readBooking } from "@/ficha/lib/readers/booking";
import { flowPage } from "@/booking/lib/flow-page";
import type { FlowPlan } from "@/booking/lib/flow";
import { MilaAcompana } from "./MilaAcompana";
import { FlowStepper, FlowSteps, type FlowStepBodyProps } from "./FlowStepper";

const r = renderToStaticMarkup;
const flags = { bookings: false, paidTours: false, directPurchase: false };
const flow: FlowPlan = { unified: true, steps: ["date-time", "people", "details", "payment", "confirmation", "my-booking"], channel: "tangol-api", payment: "stripe-travelpuzzle", leadHours: 48 };
const read = readBooking(fichaEjemplo(), { path: "/destinos/argentina/el-calafate/tour-ejemplo", flags, query: {} });
const Fecha = ({ page }: FlowStepBodyProps) => createElement("div", { "data-fecha": page.current }, "calendario");
const asesor = createElement("a", { href: "https://wa.me/5215512345678", "data-asesor": "" }, "Habla con un asesor");

describe("REQ-10958: página del paso de reserva único (componentes)", () => {
  it("REQ-10958: la barra pinta los pasos con su estado; el actual lleva aria-current y los hechos enlazan", () => {
    const page = flowPage({ read, flow, lang: "es", slug: "tour-ejemplo", query: { paso: "people" } });
    const out = r(createElement(FlowSteps, { steps: page.steps }));
    expect(out).toContain('data-pasos="6"');
    expect(out).toContain('data-paso="people" data-estado="current" aria-current="step"');
    expect(out).toContain('href="/reservar/tour-ejemplo?paso=date-time"');
    expect(out).not.toContain('href="/reservar/tour-ejemplo?paso=payment"');
  });

  it("REQ-11943: en celular se lee en qué paso va y cuál sigue; en el último no dice «Sigue»", () => {
    const page = flowPage({ read, flow, lang: "es", slug: "tour-ejemplo", query: { paso: "people" } });
    const out = r(createElement(FlowSteps, { steps: page.steps, lang: "es" }));
    expect(out).toContain(`Paso 2 de 6 · Sigue: ${page.steps[2].label}`);
    const fin = page.steps.map((s, k) => ({ ...s, state: k === 5 ? ("current" as const) : ("done" as const) }));
    expect(r(createElement(FlowSteps, { steps: fin, lang: "en" }))).toContain("Step 6 of 6</p>");
  });

  it("REQ-10958: el cuerpo registrado se monta; sin cuerpo registrado cae al asesor y nunca pinta un cobro", () => {
    const page = flowPage({ read, flow, lang: "es", slug: "tour-ejemplo", query: {} });
    const con = r(createElement(FlowStepper, { page, lang: "es", bodies: { "date-time": Fecha }, fallback: asesor, backLabel: "Volver a la ficha" }));
    expect(con).toContain('data-cuerpo="date-time"');
    expect(con).toContain("calendario");
    expect(con).not.toContain("data-asesor");

    const pago = flowPage({ read, flow, lang: "es", slug: "tour-ejemplo", query: { paso: "payment" } });
    const sin = r(createElement(FlowStepper, { page: pago, lang: "es", bodies: { "date-time": Fecha }, fallback: asesor, backLabel: "Volver a la ficha" }));
    expect(sin).toContain('data-cuerpo="advisor"');
    expect(sin).toContain("data-asesor");
    expect(sin).not.toContain("calendario");
    expect(sin).not.toMatch(/<form|tarjeta|card number/i);
  });

  it("REQ-10958: el resumen repite el título, el lugar y el precio del proveedor de la ficha y enlaza de vuelta; los atributos de datos dicen flujo, canal y cobro", () => {
    const page = flowPage({ read, flow, lang: "es", slug: "tour-ejemplo", query: {} });
    const out = r(createElement(FlowStepper, { page, lang: "es", bodies: {}, fallback: asesor, backLabel: "Volver a la ficha" }));
    expect(out).toContain('data-flujo="unico" data-canal="tangol-api" data-cobro="stripe-travelpuzzle"');
    expect(out).toContain("Tour de ejemplo");
    expect(out).toContain("El Calafate");
    expect(out).toContain('href="/destinos/argentina/el-calafate/tour-ejemplo"');
    expect(out).toContain("Volver a la ficha");
  });

  it("REQ-11458: el resumen pone «Equivale a $172 USD» bajo los pesos; sin esa nota no pinta la línea", () => {
    const page = flowPage({ read, flow, lang: "es", slug: "tour-ejemplo", query: {} });
    const con = { ...page, summary: { ...page.summary, priceText: "MXN $3,531 por persona", priceNote: "Equivale a $172 USD" } };
    expect(r(createElement(FlowStepper, { page: con, lang: "es", bodies: {}, fallback: asesor, backLabel: "Volver a la ficha" }))).toContain("Equivale a $172 USD");
    const sin = { ...page, summary: { ...page.summary, priceText: "MXN $3,531 por persona", priceNote: null } };
    expect(r(createElement(FlowStepper, { page: sin, lang: "es", bodies: {}, fallback: asesor, backLabel: "Volver a la ficha" }))).not.toContain("data-equivale");
  });

  it("REQ-11747: Mila sale en cada paso con cuerpo; si el paso ya cae al asesor, no se repite", () => {
    const mila = createElement(MilaAcompana, { lang: "es", view: { kind: "mila", title: "¿Tienes dudas?", cta: "Escribir a Mila", href: "https://wa.me/1?text=hola" } });
    for (const paso of ["date-time", "people", "details"] as const) {
      const page = flowPage({ read, flow, lang: "es", slug: "tour-ejemplo", query: { paso } });
      const out = r(createElement(FlowStepper, { page, lang: "es", bodies: { [page.current]: Fecha }, fallback: asesor, help: mila, backLabel: "Volver a la ficha" }));
      expect(out).toContain('data-ayuda="mila"');
      expect(out).toContain("Escribir a Mila");
      expect(out).not.toContain("bg-[#C12909] hover"); // no compite con el botón de compra
    }
    const sin = flowPage({ read, flow, lang: "es", slug: "tour-ejemplo", query: {} });
    expect(r(createElement(FlowStepper, { page: sin, lang: "es", bodies: {}, fallback: asesor, help: mila, backLabel: "Volver a la ficha" }))).not.toContain('data-ayuda="mila"');
  });

  it("REQ-11760: Mila va entre los pasos y el cuerpo, en los 6 idiomas, y solo si la ayuda es Mila", () => {
    const vista = { kind: "mila" as const, title: "t", cta: "Escribir a Mila", href: "https://wa.me/1?text=hola" };
    const page = flowPage({ read, flow, lang: "es", slug: "tour-ejemplo", query: {} });
    const out = r(createElement(FlowStepper, { page, lang: "es", bodies: { "date-time": Fecha }, fallback: asesor, help: createElement(MilaAcompana, { view: vista, lang: "es" }), backLabel: "Volver" }));
    expect(out.indexOf("data-pasos")).toBeLessThan(out.indexOf('data-ayuda="mila"'));
    expect(out.indexOf('data-ayuda="mila"')).toBeLessThan(out.indexOf("data-cuerpo"));
    const textos = (["es", "en", "pt", "fr", "de", "it"] as const).map((lang) => r(createElement(MilaAcompana, { view: vista, lang })));
    expect(new Set(textos).size).toBe(6);
    for (const t of textos) expect(t).toMatch(/IA|AI|KI/); // siempre dice que es una asistente con IA
    expect(r(createElement(MilaAcompana, { view: { ...vista, kind: "asesor" }, lang: "es" }))).toBe("");
  });
});
