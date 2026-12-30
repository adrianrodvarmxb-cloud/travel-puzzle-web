import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { TripByDay } from "./TripByDay";
import type { PiezaAutorizable } from "@/cart/autorizar";
import type { EstadoLinea } from "@/cart/lib/pasos";
import { itineraryView } from "@/cart/lib/itinerary-view";
import { itineraryByDay, totalsByCurrency, type ServerCartLine } from "@/cart/lib/server-store";

const line = (o: Partial<ServerCartLine>): ServerCartLine => ({
  ref: "tangol-1", date: "2027-01-16", adults: 2, children: 0, kind: "experiencia", provider: "tangol", title: "Lago Escondido",
  quote: false, amount: 240, currency: "USD", addedAt: "2026-12-11T10:00:00Z", ...o,
});
const view = (lines: ServerCartLine[]) => itineraryView({ ok: true, lines, days: itineraryByDay(lines), ...totalsByCurrency(lines) }, "es");

const texto = (h: string) => h.replace(/<[^>]*>/g, "");

const pinta = (lines: ServerCartLine[], o: { lang?: string; milaHref?: string; estados?: Record<string, EstadoLinea>; piezas?: PiezaAutorizable[] } = {}) => renderToStaticMarkup(createElement(TripByDay, { view: view(lines), hoy: "2026-12-26", ...o }));

describe("«Tu viaje por día» (componente, REQ-11163)", () => {
  it("REQ-11163: piezas con su fecha y «Quitar», total y piezas por cotizar; sin proveedor", () => {
    const out = pinta([line({}), line({ ref: "bb-2", date: "2027-01-17", quote: true, amount: null, currency: null })]);
    expect(out).toContain("Tu viaje por día");
    expect(out).toContain("sábado 16 de enero de 2027");
    expect(out).toContain('data-quitar="tangol-1|2027-01-16"');
    expect(texto(out)).toContain("Total USD $240"); // REQ-11737: total en el resumen
    expect(out).toContain("1 pieza por cotizar");
    expect(out).not.toContain("tangol\"");
  });

  it("REQ-11811: «Editar» y «Quitar» se tocan en 44×44 px o más, en los 6 idiomas (UX-01)", () => {
    const v = view([line({})]);
    Object.assign(v.days[0].items[0], { href: "/tours/a" });
    for (const lang of ["es", "en", "pt", "fr", "it", "de"] as const) {
      const fila = renderToStaticMarkup(createElement(TripByDay, { view: v, lang, hoy: "2026-12-26" })).match(/<div class="flex flex-wrap items-center gap-x-6[^>]*>.*?<\/button>/)![0];
      const zonas = fila.match(/<(a|button)\b[^>]*>/g)!;
      expect(zonas).toHaveLength(2);
      for (const z of zonas) expect(z).toMatch(/min-h-11 min-w-11/);
    }
  });

  it("REQ-11163: carrito vacío = la sección no sale", () => {
    expect(pinta([])).toBe("");
  });
});

describe("Ayuda de Mila en el carrito (REQ-11431)", () => {
  it("REQ-11431: con enlace sale el botón a Mila, traducido (REQ-11649); sin enlace no sale", () => {
    const con = pinta([line({})], { milaHref: "https://wa.me/521?text=Hola" });
    expect(con).toContain("Pedir ayuda a Mila");
    expect(con).toContain('href="https://wa.me/521?text=Hola"');
    expect(pinta([line({})], { lang: "en", milaHref: "https://wa.me/521?text=Hi" })).toContain("Ask Mila for help");
    expect(pinta([line({})])).not.toContain("data-viaje-mila");
  });
});

describe("REQ-11649: «Te armamos tu viaje»", () => {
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
    const con = pinta([line({ country: "AR" })]);
    expect(con).toContain("data-viaje-visa");
    expect(con).toContain("Visa y requisitos: Argentina");
    expect(pinta([line({})])).not.toContain("data-viaje-visa");
  });
});

describe("REQ-12398: el carrito por pasos", () => {
  const ficha = { path: "/tours/lago-escondido", image: "https://images.test/lago.jpg", operator: "Tangol" };
  const lago = line({ ficha, title: "Lago Escondido · Tour privado" });
  const lujo = line({ ref: "fch-gl", date: "2027-01-18", provider: "fantastica-china", title: "Gran Lujo", ficha: { path: "/viajes/gran-lujo", dias: 8 } });
  const pieza: PiezaAutorizable = { itemId: "tangol-1|2027-01-16", montoMxn: 4500, politica: "Cancelación sin cargo hasta 48 h. Después, 100 %", huella: "h" };
  const botones = (h: string) => h.match(/data-lo-quiero/g)?.length ?? 0;

  it("REQ-11737: cada pieza lleva foto, opción, operador, «Editar» a su ficha y «Quitar»; una línea vieja sale sin foto ni «Editar»", () => {
    const out = pinta([lago, line({ ref: "bb-2", title: "Bus turístico", date: "2027-01-17" })]);
    expect(out).toContain("lago.jpg");
    expect(texto(out)).toContain("Lago EscondidoTour privado");
    expect(out).toContain("Operado por Tangol");
    expect(out.match(/>Editar</g)).toHaveLength(1);
    expect(out.match(/data-quitar=/g)).toHaveLength(2);
  });

  it("REQ-12398: con varias hay un solo botón, «Lo quiero», en la que toca, y lleva a reservarla con lo ya elegido", () => {
    const out = pinta([lago, lujo], { milaHref: "https://wa.me/521" });
    expect(botones(out)).toBe(1);
    expect(out).toMatch(/href="\/reservar\/lago-escondido\?fecha=2027-01-16&amp;adultos=2&amp;ninos=0"[^>]*>Lo quiero</);
    expect(texto(out)).toContain("Elegiste 2 viajes. Se reservan y pagan uno por uno.");
    expect(texto(out)).toContain("Empieza con este");
    expect(texto(out)).toContain("Después sigue este");
    expect(texto(out)).toContain("Son 2 pagos: uno por cada viaje.");
    expect(texto(out)).not.toMatch(/Reservar|Hoy pagas|Se paga aparte|lista|asesor|3 ?%/);
  });

  it("REQ-12398: una ya pedida dice hasta cuándo se confirma y ya no se edita ni se quita; el botón pasa a la que sigue", () => {
    const out = pinta([lago, lujo], { estados: { "tangol-1|2027-01-16": { estado: "confirmando", href: "/mi-cuenta/reservas#SOL-1", plazo: "jueves 31 de diciembre" } } });
    expect(texto(out)).toContain("Ya va 1 de 2. Falta el segundo viaje.");
    expect(texto(out)).toContain("Confirmando tu lugar");
    expect(texto(out)).toContain("Te confirmamos a más tardar el jueves 31 de diciembre.");
    expect(out).toContain('href="/mi-cuenta/reservas#SOL-1"');
    expect(texto(out)).not.toMatch(/Solicitud enviada|correo/);
    expect(out.match(/data-quitar=/g)).toHaveLength(1);
    expect(out).toMatch(/href="\/viajes\/gran-lujo\?[^"]*#solicitar"[^>]*>Lo quiero</);
  });

  it("REQ-12398: con el cobro encendido, «Lo quiero» autoriza en su tarjeta (botón, no enlace), con su política a la vista", () => {
    const out = pinta([lago], { piezas: [pieza] });
    expect(botones(out)).toBe(1);
    expect(out).toMatch(/<button[^>]*data-lo-quiero/);
    expect(out).toMatch(/Si cancelas<\/p><p>Cancelación sin cargo hasta 48 h<\/p><details><summary[^>]*>Ver todas las reglas<\/summary><ul[^>]*><li>Después, 100 %<\/li>/);
    expect(texto(out)).not.toMatch(/Empieza con este|Elegiste|Son 1/); // con una sola no hay pasos
  });

  it("REQ-12398: «Lo quiero» sale rojo también cuando es enlace (no un valor de un archivo de cliente)", () => {
    const f = readFileSync("src/components/cart/cta.ts", "utf8"), t = readFileSync("src/components/cart/TripByDay.tsx", "utf8");
    expect(f).not.toMatch(/^['"]use client/m);
    expect(t).toMatch(/import \{ CTA \} from '\.\/cta'/);
  });

  it("REQ-12398: lo por cotizar o sin ficha no lleva botón ni número", () => {
    const out = pinta([line({ ficha, quote: true, amount: null, currency: null })]);
    expect(botones(out)).toBe(0);
    expect(out).toContain('data-estado="aparte"');
    expect(out).toContain(">Editar<");
  });
});
