import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { DESCRIPCION_MARCA, marcaOrgFields, preguntasMarca, preguntasMarcaLd, telefonoVisible } from "./marca";
import { llmsTxt } from "@/seo/lib/robots";
import { aboutContent } from "./content";

describe("marca Travel Puzzle para Google e IA", () => {
  it("REQ-11611: la Organization dice que es agencia de viajes, con fundación, nombres alternos y el RNT de /terminos", () => {
    const o = marcaOrgFields();
    expect(o["@type"]).toEqual(["Organization", "TravelAgency"]);
    expect(o.alternateName).toContain("Travel Puzzle agencia de viajes");
    expect(o.foundingDate).toBe("2023-05-16");
    expect(o.identifier).toEqual({ "@type": "PropertyValue", name: "Registro Nacional de Turismo", value: "0410005dffc63" });
    expect(DESCRIPCION_MARCA).toMatch(/No es un juego de rompecabezas/);
    expect(readFileSync("src/app/layout.tsx", "utf8")).toContain("...marcaOrgFields()");
  });

  it("REQ-11611: las preguntas de marca aclaran que no es un juego y dan registro y contacto reales", () => {
    const es = preguntasMarca("es", { telefono: "55 3649 0320", email: "info@travelpuzzle.com.mx" });
    expect(es.map((p) => p.q)).toEqual([
      "¿Qué es Travel Puzzle?",
      "¿Travel Puzzle es un juego de rompecabezas?",
      "¿Travel Puzzle es una agencia registrada?",
      "¿Cómo reservo con Travel Puzzle?",
      "¿Cómo contacto a Travel Puzzle?",
    ]);
    expect(es[2].a).toContain("0410005dffc63");
    expect(es[4].a).toContain("WhatsApp 55 3649 0320 o info@travelpuzzle.com.mx");
    // Sin datos de contacto, la pregunta de contacto no sale (nunca se inventa).
    expect(preguntasMarca("en").map((p) => p.q)).not.toContain("How do I contact Travel Puzzle?");
    const ld = preguntasMarcaLd(es);
    expect(ld["@type"]).toBe("FAQPage");
    expect(ld.mainEntity[1]).toMatchObject({ "@type": "Question", name: es[1].q, acceptedAnswer: { "@type": "Answer", text: es[1].a } });
  });

  it("REQ-11611: teléfono visible desde WHATSAPP_NUMBER, con o sin 52", () => {
    expect(telefonoVisible("525536490320")).toBe("55 3649 0320");
    expect(telefonoVisible("5215536490320")).toBe("55 3649 0320");
    expect(telefonoVisible("5536490320")).toBe("55 3649 0320");
    expect(telefonoVisible("123")).toBeNull();
    expect(telefonoVisible(undefined)).toBeNull();
  });

  it("REQ-11611: llms.txt abre con «Sobre Travel Puzzle» y /nosotros lleva la marca en su título", () => {
    const txt = llmsTxt({ siteUrl: "https://travelpuzzle.com.mx", destinations: [], marca: preguntasMarca("es") });
    expect(txt.indexOf("## Sobre Travel Puzzle")).toBeGreaterThan(-1);
    expect(txt.indexOf("## Sobre Travel Puzzle")).toBeLessThan(txt.indexOf("## Secciones"));
    expect(txt).toContain("¿Travel Puzzle es un juego de rompecabezas? No.");
    expect(llmsTxt({ siteUrl: "https://travelpuzzle.com.mx", destinations: [] })).not.toContain("## Sobre Travel Puzzle");
    expect(aboutContent("es").meta.title).toBe("Agencia de viajes mexicana: quiénes somos");
    expect(readFileSync("src/app/nosotros/page.tsx", "utf8")).toContain("preguntasMarcaLd(preguntas)");
  });
});
