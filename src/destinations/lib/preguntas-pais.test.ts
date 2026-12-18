import { describe, it, expect } from "vitest";
import { destinationTree } from "./catalog";
import { fx, tour } from "../fixtures/destinos";
import { countryPage } from "./page-model";
import { preguntasPais } from "./preguntas-pais";

const site = "https://travelpuzzle.com.mx";
const tree = destinationTree({ ...fx, tours: [tour(20, 2, { title: "Cusco colonial", reviews: 700 }), tour(10, 1, { title: "Centro Histórico", reviews: 900 })].map((t) => ({ ...t, providerId: "bemyguest" })), trips: [], now: new Date("2026-11-05T12:00:00Z") });
const peru = tree.find((c) => c.iso2 === "PE")!;
const mx = tree.find((c) => c.iso2 === "MX")!;

describe("REQ-11577: preguntas frecuentes para viajar desde México en la página de país (G-MX2)", () => {
  it("REQ-11577: Perú en español trae visa con pasaporte mexicano (dato de visa-pais con su fuente), pago en pesos y asesor", () => {
    const f = preguntasPais(peru, "es");
    expect(f.map((x) => x.q)).toEqual([
      "¿Necesito visa para viajar a Perú con pasaporte mexicano?",
      "¿En qué moneda pago?",
      "¿Me ayudan a armar el viaje?",
    ]);
    expect(f[0].a).toMatch(/Fuente: .*Consultado el/);
    expect(f[0].a).toMatch(/pasaporte mexicano/);
  });
  it("REQ-11577: la página de país lleva las preguntas y un FAQPage con las mismas", () => {
    const p = countryPage(peru, site);
    expect(p.faq).toHaveLength(3);
    const ld = p.jsonLd.find((x) => (x as { "@type"?: string })["@type"] === "FAQPage") as { mainEntity: { name: string }[] };
    expect(ld.mainEntity.map((q) => q.name)).toEqual(p.faq.map((q) => q.q));
  });
  it("REQ-11577: sin dato de visa no hay pregunta de visa (no se inventa); México y otros idiomas sin preguntas", () => {
    expect(preguntasPais({ ...peru, iso2: "ZZ" }, "es").some((x) => /visa/.test(x.q))).toBe(false);
    expect(preguntasPais(mx, "es")).toEqual([]);
    expect(preguntasPais(peru, "en")).toEqual([]);
    expect(countryPage(mx, site).jsonLd.some((x) => (x as { "@type"?: string })["@type"] === "FAQPage")).toBe(false);
  });
});
