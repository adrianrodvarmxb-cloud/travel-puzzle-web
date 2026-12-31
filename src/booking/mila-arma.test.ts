// REQ-11807, REQ-11808: «Mila arma mi viaje». npx vitest run src/booking/mila-arma.test.ts
// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it } from "vitest";
import { FichaPanel } from "@/components/ficha/FichaPanel";
import { MilaChat } from "@/components/reserva/MilaChat";
import type { PanelView } from "@/ficha/lib/panel-view";
import { leerFlags } from "@/site/lib/banderas";
import { milaArmaContexto, milaArmaCopy, milaArmaOn, milaGraciasCopy } from "./lib/mila-arma";
import { MILA_CHAT_COPY } from "./lib/mila-chat";
import { milaArmaFicha, milaArmaGracias } from "./mila-arma";
import { contextoFirmado } from "./mila-chat";

const LANGS = ["es", "en", "pt", "fr", "de", "it"] as const;
const SECRETO = "x".repeat(40);
const env = { MILA_CHAT_WEB_ON: "preview", MILA_ARMA_ON: "preview", MILA_AVISOS_SECRET: SECRETO };
const ficha = { title: "Glaciar Perito Moreno", lang: "es" as const, options: [] };
const ayuda = { kind: "mila" as const, title: "", cta: "Escribir a Mila", href: "https://wa.me/1?text=x" };
const pide = (x: object = {}) => milaArmaFicha({ ficha, slug: "glaciar-perito-moreno", query: {}, ayuda, env, host: "localhost", ...x });
const reserva = { tripTitle: "Glaciar Perito Moreno", date: "2027-01-23", adults: 2, children: 1, infants: 0 };

describe("REQ-11807: segundo botón en la ficha", () => {
  it("REQ-11807: en producción nace apagado, y necesita también la ventana de Mila", async () => {
    const flags = JSON.parse(/"FLAGS":\s*("(?:[^"\\]|\\.)*")/.exec(readFileSync("wrangler.jsonc", "utf8"))![1]) as string;
    expect(leerFlags(flags).MILA_ARMA_ON).toBe("preview");
    expect(milaArmaOn(env, "travelpuzzle.com.mx")).toBe(false);
    expect(milaArmaOn(env, "localhost")).toBe(true);
    expect(milaArmaOn({ MILA_ARMA_ON: "true" }, "travelpuzzle.com.mx")).toBe(false);
    expect(milaArmaOn({ MILA_ARMA_ON: "true", MILA_CHAT_WEB_ON: "true" }, "travelpuzzle.com.mx")).toBe(true);
    expect(await pide({ host: "travelpuzzle.com.mx" })).toBeNull();
  });

  it("REQ-11807: sin Mila en esa ficha (asesor) o sin secreto no sale", async () => {
    expect(await pide({ ayuda: { ...ayuda, kind: "asesor" } })).toBeNull();
    expect(await pide({ ayuda: null })).toBeNull();
    expect(await pide({ env: { ...env, MILA_AVISOS_SECRET: undefined } })).toBeNull();
  });

  it("REQ-11807: Mila recibe la experiencia, la fecha y las personas ya elegidas, firmadas (UX-44)", async () => {
    const p = (await pide({ query: { fecha: "2027-01-23", adultos: "2", ninos: "1" } }))!;
    expect(p.compra.contexto).toBe("ARMAR VIAJE: está viendo la ficha de «Glaciar Perito Moreno» y quiere armar su viaje con esa experiencia; no ha comprado nada; slug «glaciar-perito-moreno» (su ficha completa sale con ver_viaje); fecha 2027-01-23; 2 adultos, 1 niños");
    expect(await contextoFirmado(p.compra, SECRETO)).toBe(true);
    expect(p.resumen).toContain("Glaciar Perito Moreno · ");
    expect(p.whatsappHref).toBe(ayuda.href);
    expect((await pide())!.compra.contexto).not.toMatch(/null|undefined|fecha|adultos/);
    expect((await pide())!.resumen).toBe("Glaciar Perito Moreno");
    expect(milaArmaContexto({ slug: "a".repeat(200), titulo: "o".repeat(900) }).length).toBeLessThanOrEqual(600);
  });

  it("REQ-11807: con contorno, de 48 px, dice que es IA y cabe en una línea, en los 6 idiomas", () => {
    for (const lang of LANGS) {
      const copy = milaArmaCopy(lang);
      expect(copy.cta.length).toBeLessThanOrEqual(30);
      expect(copy.text).toMatch(/\bIA\b|\bAI\b|KI-/);
      const h = renderToStaticMarkup(createElement(MilaChat, { boton: true, copy, compra: { contexto: "x", firma: "y" }, resumen: "r", whatsappHref: "https://wa.me/1" }));
      expect(h).toContain(`>${copy.cta}</button>`);
      expect(h).toContain("min-h-12 w-full items-center justify-center rounded-xl border");
      expect(h.split("<dialog")[0]).not.toMatch(/bg-\[#C12909\]|wa\.me/);
    }
    expect(new Set(LANGS.map((l) => milaArmaCopy(l).cta)).size).toBe(6);
  });

  it("REQ-11823: en la ficha y tras reservar, volver y esperar no hablan de una compra que no existe (UX-04, UX-60)", () => {
    for (const l of LANGS) for (const c of [milaArmaCopy(l), milaGraciasCopy(l)]) {
      expect(c.back).not.toBe(MILA_CHAT_COPY[l].back);
      expect(c.slow).not.toBe(MILA_CHAT_COPY[l].slow);
    }
    expect(milaArmaCopy("es").back).toBe("Volver a la experiencia");
  });

  it("REQ-11807: reemplaza a «Escribir a Mila» en el panel, no se suma (UX-02)", () => {
    const panel = { plan: { control: "calendar" }, price: null, cancellation: null, payment: null, addToTrip: null, advisor: ayuda, tipGuide: null, paidPolicy: null } as unknown as PanelView;
    const controls = { calendar: () => createElement("i", null, "calendario") } as never;
    const pinta = (mila?: React.ReactNode) => renderToStaticMarkup(createElement(FichaPanel, { panel, lang: "es", controls, mila }));
    expect(pinta()).toContain("Escribir a Mila");
    const con = pinta(createElement("b", null, "Mila arma mi viaje"));
    expect(con).toContain("Mila arma mi viaje");
    expect(con).not.toContain("Escribir a Mila");
  });
});

describe("REQ-11807: el botón en celular", () => {
  it("REQ-11807: sale bajo el título aunque el panel quede al fondo, en las dos plantillas de ficha", () => {
    expect(readFileSync("src/app/destinos/[pais]/[ciudad]/[slug]/page.tsx", "utf8")).toContain("mobileAdd={movil.panelOnMobile ? mila ");
    expect(readFileSync("src/components/trips/TripFichaUnica.tsx", "utf8")).toContain("mobileAdd={mila}");
  });

  it("REQ-11807: los dos botones siguen la misma plática", async () => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    sessionStorage.clear();
    const caja = document.body.appendChild(document.createElement("div"));
    await act(async () => createRoot(caja).render(createElement(MilaChat, { boton: true, ...(await pide())! })));
    const boton = caja.querySelector("button")!, ventana = caja.querySelector("dialog")!;
    await act(async () => boton.click());
    await act(async () => ventana.close());
    sessionStorage.setItem(`tp-mila-platica:${location.pathname}`, JSON.stringify({ sesion: "s", mensajes: [{ yo: true, t: "tengo cuatro días" }] }));
    await act(async () => boton.click());
    expect(caja.textContent).toContain("tengo cuatro días");
  });
});

describe("REQ-11808: al terminar la reserva", () => {
  beforeEach(() => { (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true; sessionStorage.clear(); document.body.innerHTML = ""; });

  const monta = async () => {
    const p = (await milaArmaGracias({ reserva, lang: "es", whatsappHref: "https://wa.me/1", env, host: "localhost" }))!;
    const caja = document.body.appendChild(document.createElement("div"));
    await act(async () => createRoot(caja).render(createElement(MilaChat, { soloSinPlatica: true, ...p })));
    return caja;
  };

  it("REQ-11808: se ofrece a quien no ha platicado con Mila, sin abrir la ventana", async () => {
    const caja = await monta();
    expect(caja.textContent).toContain("¿Armamos el resto de tu viaje?");
    expect(caja.querySelector("dialog")!.hasAttribute("open")).toBe(false);
  });

  it("REQ-11808: a quien ya platicó no se le insiste (UX-40)", async () => {
    sessionStorage.setItem(`tp-mila-platica:${location.pathname}`, JSON.stringify({ sesion: "s", mensajes: [{ yo: true, t: "hola" }] }));
    expect((await monta()).innerHTML).toBe("");
  });

  it("REQ-11808: el contexto dice que ya reservó, sin folio ni datos de la persona, y apagada no sale", async () => {
    const p = (await milaArmaGracias({ reserva, lang: "es", whatsappHref: "https://wa.me/1", env, host: "localhost" }))!;
    expect(p.compra.contexto).toBe("ARMAR VIAJE: ya reservó y pagó «Glaciar Perito Moreno» y quiere armar el resto de su viaje; fecha 2027-01-23; 2 adultos, 1 niños");
    expect(await milaArmaGracias({ reserva, lang: "es", whatsappHref: "https://wa.me/1", env, host: "travelpuzzle.com.mx" })).toBeNull();
    expect(new Set(LANGS.map((l) => milaGraciasCopy(l).title)).size).toBe(6);
  });
});
