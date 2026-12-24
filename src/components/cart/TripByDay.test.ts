import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { TripByDay } from "./TripByDay";
import { itineraryView } from "@/cart/lib/itinerary-view";
import { itineraryByDay, totalsByCurrency, type ServerCartLine } from "@/cart/lib/server-store";

const line = (o: Partial<ServerCartLine>): ServerCartLine => ({
  ref: "tangol-1", date: "2027-01-16", adults: 2, children: 0, kind: "experiencia", provider: "tangol", title: "Lago Escondido",
  quote: false, amount: 240, currency: "USD", addedAt: "2026-12-11T10:00:00Z", ...o,
});
const view = (lines: ServerCartLine[]) => itineraryView({ ok: true, lines, days: itineraryByDay(lines), ...totalsByCurrency(lines) }, "es");

const texto = (h: string) => h.replace(/<[^>]*>/g, "");

describe("«Tu viaje por día» (componente, REQ-11163)", () => {
  it("REQ-11163: días, piezas con «Quitar», total y piezas por cotizar; sin proveedor", () => {
    const out = renderToStaticMarkup(createElement(TripByDay, { view: view([line({}), line({ ref: "bb-2", date: "2027-01-17", quote: true, amount: null, currency: null })]) }));
    expect(out).toContain("Tu viaje por día");
    expect(out).toContain('data-dia="2027-01-16"');
    expect(out).toContain("sábado 16 de enero de 2027");
    expect(out).toContain('data-quitar="tangol-1|2027-01-16"');
    expect(texto(out)).toContain("Total USD $240"); // REQ-11737: total en el resumen
    expect(out).toContain("1 pieza por cotizar");
    expect(out).not.toContain("tangol\"");
  });

  it("REQ-11811: «Pagar», «Editar» y «Quitar» se tocan en 44×44 px o más, en los 6 idiomas (UX-01)", () => {
    const v = view([line({})]);
    Object.assign(v.days[0].items[0], { href: "/tours/a", segundo: { href: "/pagar/a" } });
    for (const lang of ["es", "en", "pt", "fr", "it", "de"] as const) {
      const fila = renderToStaticMarkup(createElement(TripByDay, { view: v, lang })).match(/<div class="col-start-2 flex flex-wrap[^>]*>.*?<\/button>/)![0];
      const zonas = fila.match(/<(a|button)\b[^>]*>/g)!;
      expect(zonas).toHaveLength(3);
      for (const z of zonas) expect(z).toMatch(/min-h-11 min-w-11/);
    }
  });

  it("REQ-11163: carrito vacío = la sección no sale", () => {
    expect(renderToStaticMarkup(createElement(TripByDay, { view: view([]) }))).toBe("");
  });
});

describe("Botón «Revisar mi viaje con Mila» (REQ-11431)", () => {
  it("REQ-11431: con enlace sale el botón a Mila; sin enlace no sale", () => {
    const con = renderToStaticMarkup(createElement(TripByDay, { view: view([line({})]), milaHref: "https://wa.me/521?text=Hola" }));
    expect(con).toContain("data-viaje-mila");
    expect(con).toContain("Revisar mi viaje con Mila");
    expect(con).toContain('href="https://wa.me/521?text=Hola"');
    expect(renderToStaticMarkup(createElement(TripByDay, { view: view([line({})]) }))).not.toContain("data-viaje-mila");
  });
});

describe("REQ-11649: «Te armamos tu viaje» y el botón de Mila en el idioma de la página", () => {
  it("REQ-11649: el botón de Mila sale traducido (antes siempre en español)", () => {
    const en = renderToStaticMarkup(createElement(TripByDay, { view: view([line({})]), lang: "en", milaHref: "https://wa.me/521?text=Hi" }));
    expect(en).toContain("Review my trip with Mila");
    expect(en).not.toContain("Revisar mi viaje con Mila");
  });

  it("REQ-11649: el bloque pinta solo los pasos encendidos, numerados en orden", async () => {
    const { TeArmamosTuViaje } = await import("./TeArmamosTuViaje");
    const { teArmamos } = await import("@/cart/lib/te-armamos");
    const out = renderToStaticMarkup(createElement(TeArmamosTuViaje, { view: teArmamos("es", { mila: true, confirma: false }) }));
    expect(out).toContain("Te armamos tu viaje");
    expect(out.match(/data-paso=/g)).toHaveLength(3);
    expect(out).not.toContain("Te confirmamos cada tour");
  });
});

describe("REQ-11650: «Visa y requisitos» en «Tu viaje por día»", () => {
  it("REQ-11650: con países en las piezas sale la sección; sin país, no", () => {
    const con = renderToStaticMarkup(createElement(TripByDay, { view: view([line({ country: "AR" })]) }));
    expect(con).toContain("data-viaje-visa");
    expect(con).toContain("Visa y requisitos de tu viaje");
    expect(renderToStaticMarkup(createElement(TripByDay, { view: view([line({})]) }))).not.toContain("data-viaje-visa");
  });
});

describe("REQ-11737: pantalla del carrito", () => {
  const ficha = { path: "/tours/lago-escondido", image: "https://images.test/lago.jpg", operator: "Tangol" };
  const lineas = [line({ ficha }), line({ ref: "bb-2", provider: "big-bus", title: "Bus turístico", date: "2027-01-17", amount: 60, currency: "MXN" })];
  const pago = { totalMxn: 4500, piezas: [{ itemId: "tangol-1|2027-01-16", servicio: "Lago Escondido", opera: "Tangol", fecha: "2027-01-16", montoMxn: 4500, politica: "Cancelación sin cargo hasta 48 h. Después, 100 %" }] };
  const pinta = (o: object) => renderToStaticMarkup(createElement(TripByDay, { view: view(lineas), ...o }));

  it("REQ-11737: cada pieza lleva foto, operador, «Editar» a su ficha y «Quitar»; una línea vieja sale sin foto ni «Editar»", () => {
    const out = pinta({});
    expect(out).toContain("lago.jpg");
    expect(out).toContain("Operado por Tangol");
    expect(out).toContain('href="/tours/lago-escondido"');
    expect(out.match(/>Editar</g)).toHaveLength(1);
    expect(out.match(/data-quitar=/g)).toHaveLength(2);
  });

  it("REQ-11737: con el cobro encendido, el total es el de la autorización, «Continuar» baja a ese paso y lo demás sale aparte", () => {
    const out = pinta({ pago, milaHref: "https://wa.me/521?text=Hola" });
    expect(texto(out)).toContain("Total MXN $4,500");
    expect(out.match(/href="#autorizar-viaje"/g)).toHaveLength(2); // resumen y barra de celular
    expect(out).toContain("Cancelación sin cargo hasta 48 h");
    expect(texto(out.slice(out.indexOf("data-fuera-del-pago")))).toContain("No entra en este pagoBus turístico");
    expect(out).toContain("Revisar mi viaje con Mila");
    expect(texto(out)).not.toMatch(/Hoy pagas|Se paga aparte/);
  });

  it("REQ-11737: con el cobro apagado no hay «Continuar»: el paso es Mila, y sin Mila no hay botón que no haga nada", () => {
    const con = pinta({ milaHref: "https://wa.me/521?text=Hola" });
    expect(con).not.toContain("#autorizar-viaje");
    expect(con.match(/Revisar mi viaje con Mila/g)).toHaveLength(2);
    expect(pinta({})).not.toContain("data-barra-carrito");
  });
});
