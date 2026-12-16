import { describe, expect, it } from "vitest";
import { addFormCopy, addLocator, addRequestBody, addResultMessage } from "./add-request";

const loc = { source: "tour" as const, slug: "lago-escondido", lang: "es" as const };

describe("«Agregar a mi viaje» desde la ficha: petición y respuesta (REQ-11163)", () => {
  it("REQ-11163: arma el cuerpo que acepta la ruta del carrito, sin precio, con la referencia en minúsculas", () => {
    const r = addRequestBody(loc, "TANGOL-123", { date: "2027-01-15", adults: "2", children: "1", guardian: true /* REQ-11410 */ });
    expect(r).toEqual({ ok: true, body: { source: "tour", slug: "lago-escondido", lang: "es", ref: "tangol-123", date: "2027-01-15", adults: 2, children: 1, kind: "experiencia", guardian: true } });
    expect(JSON.stringify(r)).not.toMatch(/amount|price|currency/);
  });

  it("REQ-11163: sin fecha o con personas fuera de rango no se manda nada y se explica en el idioma de la ficha", () => {
    expect(addRequestBody(loc, "tangol-1", { date: "", adults: "2", children: "0" })).toEqual({ ok: false, error: "Elige la fecha." });
    expect(addRequestBody({ ...loc, lang: "en" }, "tangol-1", { date: "", adults: "2", children: "0" })).toEqual({ ok: false, error: "Choose a date." });
    expect(addRequestBody(loc, "tangol-1", { date: "2027-01-15", adults: "0", children: "0" })).toEqual({ ok: false, error: "Indica cuántas personas viajan (1 a 20 adultos)." });
    expect(addRequestBody(loc, "tangol-1", { date: "2027-02-30", adults: "1", children: "0" })).toEqual({ ok: false, error: "Elige la fecha." });
    expect(addRequestBody(loc, "tangol-1", { date: "2027-01-15", adults: "2", children: "-1" }).ok).toBe(false);
  });

  it("REQ-11163: 200 = agregado con enlace a Arma tu viaje; error del servidor en español tal cual; 404 vacío = carrito apagado", () => {
    expect(addResultMessage(200, { ok: true, lines: [] }, "es")).toEqual({ ok: true, text: "Listo: se agregó a tu viaje." });
    expect(addResultMessage(200, { ok: true }, "en")).toEqual({ ok: true, text: "Done: added to your trip." });
    expect(addResultMessage(409, { ok: false, error: "Esta experiencia se reserva por separado." }, "es")).toEqual({ ok: false, text: "Esta experiencia se reserva por separado." });
    expect(addResultMessage(409, { ok: false, error: "Esta experiencia se reserva por separado." }, "en")).toEqual({ ok: false, text: "We couldn't add it to your trip. Please try again." });
    expect(addResultMessage(404, null, "es")).toEqual({ ok: false, text: "Por ahora no se puede agregar a tu viaje." });
    expect(addResultMessage(500, "x", "es")).toEqual({ ok: false, text: "No se pudo agregar a tu viaje. Intenta de nuevo." });
  });

  it("REQ-11163: textos del formulario en los dos idiomas", () => {
    expect(addFormCopy("es")).toMatchObject({ date: "Fecha", adults: "Adultos", children: "Menores", confirm: "Agregar", view: "Ver mi viaje", href: "/arma-tu-viaje" });
    expect(addFormCopy("en")).toMatchObject({ date: "Date", confirm: "Add", view: "See my trip", href: "/arma-tu-viaje" });
  });

  it("REQ-11163: la ficha se ubica por fuente y slug; idiomas sin carrito propio caen a español; slug raro = sin botón", () => {
    expect(addLocator("viaje", "egipto-clasico", "en")).toEqual({ source: "viaje", slug: "egipto-clasico", lang: "en" });
    expect(addLocator("tour", "lago-escondido", "pt")).toEqual({ source: "tour", slug: "lago-escondido", lang: "es" });
    expect(addLocator("tour", "Lago Escondido", "es")).toBeNull();
  });
});

describe("REQ-11410: «Agregar a mi viaje» con menores pide la casilla del padre, madre o tutor", () => {
  it("REQ-11410: con menores y sin la casilla, no se manda y se explica en el idioma de la ficha", () => {
    expect(addRequestBody(loc, "tangol-1", { date: "2027-01-15", adults: "2", children: "1" })).toEqual({ ok: false, error: "Como viaja un menor, marca la confirmación del padre, madre o tutor." });
    expect(addRequestBody({ ...loc, lang: "en" }, "tangol-1", { date: "2027-01-15", adults: "2", children: "1" }).ok).toBe(false);
  });
  it("REQ-11410: con la casilla el cuerpo lleva guardian: true; sin menores no lo lleva", () => {
    const r = addRequestBody(loc, "tangol-1", { date: "2027-01-15", adults: "2", children: "1", guardian: true });
    expect(r.ok && r.body.guardian).toBe(true);
    const s = addRequestBody(loc, "tangol-1", { date: "2027-01-15", adults: "2", children: "0" });
    expect(s.ok && "guardian" in s.body).toBe(false);
  });
});
