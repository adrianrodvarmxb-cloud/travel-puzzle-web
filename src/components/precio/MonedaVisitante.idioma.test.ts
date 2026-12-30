// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { LanguageProvider } from "@/lib/language-context";
import { LineaVisitante } from "./MonedaVisitante";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

it("REQ-11880: la nota bajo el precio sale en el idioma de la visita sin que la tarjeta lo pase", async () => {
  vi.stubGlobal("fetch", async () => ({ ok: true, json: async () => ({ moneda: { code: "USD", perMxn: 1 / 18 } }) }));
  (window as unknown as { happyDOM: { setURL(u: string): void } }).happyDOM.setURL("https://travelpuzzle.com.mx/en/traslados"); // el idioma lo manda la URL (REQ-654)
  const host = document.createElement("div");
  const root = createRoot(host);
  const linea = createElement(LineaVisitante, { text: "Equivalent to $53 USD", main: "From MXN $1,090" });
  await act(async () => { root.render(createElement(LanguageProvider, { initialLanguage: "en", locked: true, children: linea })); });
  await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
  // REQ-11906 (main): misma moneda que el visitante → los pesos del cargo, en su idioma.
  expect(host.textContent).toContain("Charged in Mexican pesos: MXN $1,090");
  expect(host.textContent).not.toContain("Se cobra");
  await act(async () => root.unmount());
});
