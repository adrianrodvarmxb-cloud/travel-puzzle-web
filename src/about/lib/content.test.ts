import { describe, expect, it } from "vitest";
import { aboutContent, visibleAboutSections, ABOUT_SECTIONS, hasPendingGap, agencyFacts, aboutSectionsToShow } from "./content";
import { PROHIBIDAS_SITIO, textsOf } from "@/site/lib/vocab";

describe("contenido de /nosotros", () => {
  it("REQ-243: H1 «Nosotros» (igual que el enlace del pie) y description ≤155", () => {
    expect(aboutContent("es").h1).toBe("Nosotros");
    expect(aboutContent("en").h1).toBe("About us");
    expect(aboutContent("es").meta.description.length).toBeLessThanOrEqual(155);
  });

  it("REQ-243: un bloque pendiente o con hueco [PO: …] no se pinta", () => {
    const c = aboutContent("es");
    const visible = visibleAboutSections(c).map((s) => s.id);
    // Lo que falta del cliente (frase) sigue en borrador; historia y equipo (REQ-11262) y misión y visión (REQ-11792) los aprobó el PO.
    expect(visible).not.toContain("frase");
    expect(visible).toContain("como-trabajamos");
    for (const s of visibleAboutSections(c)) expect(hasPendingGap(s), s.id).toBe(false);
  });

  it("REQ-243: aunque se marque «aprobado», un bloque con [PO: …] sigue oculto", () => {
    const c = aboutContent("es");
    const forced = { ...c, sections: c.sections.map((s) => ({ ...s, status: "aprobado" as const })) };
    const ids = visibleAboutSections(forced).map((s) => s.id);
    expect(ids).not.toContain("frase");
  });

  it("REQ-243: los huecos del borrador están marcados [PO: …] (nada se rellena)", () => {
    const frase = aboutContent("es").sections.find((s) => s.id === "frase")!;
    expect(hasPendingGap(frase)).toBe(true);
  });

  it("REQ-3497: /nosotros no muestra la sección de cifras (oculta, reversible) en es ni en en", () => {
    for (const lang of ["es", "en"] as const) {
      const v = visibleAboutSections(aboutContent(lang));
      expect(v.map((s) => s.id)).not.toContain("cifras");
      expect(aboutContent(lang).sections.some((s) => s.id === "cifras")).toBe(true);
    }
  });

  it("REQ-244: sin vocabulario prohibido, sin FREETOUR ni proveedores, sin «expertos» ni garantías (es y en)", () => {
    for (const lang of ["es", "en"]) {
      const all = textsOf(visibleAboutSections(aboutContent(lang))).concat(textsOf(aboutContent(lang).meta), aboutContent(lang).lead);
      expect(all.filter((t) => PROHIBIDAS_SITIO.test(t)), lang).toEqual([]);
    }
  });

  it("REQ-10980: el RNT nuevo (alfanumérico) sale completo en /nosotros y el anterior ya no aparece", () => {
    expect(agencyFacts().rnt).toBe("0410005dffc63");
    expect(agencyFacts("Registro Nacional de Turismo No. 0410005dffc63.").rnt).toBe("0410005dffc63");
    const agencia = aboutContent("es").sections.find((s) => s.id === "agencia")!;
    expect(JSON.stringify(agencia)).toContain("0410005dffc63");
    expect(JSON.stringify(aboutContent("en"))).not.toContain("04100050179");
  });

  it("REQ-243: los datos de la agencia salen del texto vigente de /terminos (fuente única), sin domicilio", () => {
    expect(agencyFacts()).toEqual({ holder: "Claudia Leticia Rodríguez Laveaga", rnt: "0410005dffc63", profeco: "6635-2023" });
    expect(agencyFacts("texto sin datos")).toEqual({ holder: null, rnt: null, profeco: null });
    const agencia = aboutContent("es").sections.find((s) => s.id === "agencia")!;
    expect(JSON.stringify(agencia)).not.toMatch(/Lázaro|Cárdenas|Esperanza|34080/);
  });

  it("REQ-12467: el contrato ante Profeco enlaza su documento en el registro oficial, en los 6 idiomas", () => {
    for (const lang of ["es", "en", "pt", "fr", "de", "it"] as const) {
      const agencia = aboutContent(lang).sections.find((s) => s.id === "agencia")!;
      const hrefs = agencia.kind === "facts" ? agencia.rows.flatMap((r) => (r.link ? [r.link.href] : [])) : [];
      expect(hrefs, lang).toEqual(["https://rpca.profeco.gob.mx/getDoc?p=6635-2023"]);
    }
  });

  it("REQ-243 (D8): sin cifras del catálogo, «Hoy en el sitio» no sale ni con su título", () => {
    // REQ-3497 ocultó «cifras»; la regla de REQ-243 se sigue probando con la sección forzada a aprobada.
    const c = aboutContent("es");
    const v = c.sections.map((s) => ({ ...s, status: "aprobado" as const })).filter((s) => s.kind === "stats");
    expect(aboutSectionsToShow(v, null).map((s) => s.id)).not.toContain("cifras");
    expect(aboutSectionsToShow(v, { tours: 0, cities: 0, countries: 0, rating: null }).map((s) => s.id)).not.toContain("cifras");
    expect(aboutSectionsToShow(v, { tours: 5, cities: 0, countries: 0, rating: null }).map((s) => s.id)).toContain("cifras");
  });

  it("REQ-244: todas las secciones declaradas tienen id único", () => {
    const ids = aboutContent("es").sections.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.sort()).toEqual([...ABOUT_SECTIONS].sort());
  });
});

describe("REQ-11261: historia de Nosotros con los datos del PO", async () => {
  const { aboutContent, visibleAboutSections } = await import("./content");
  it("REQ-11261: el borrador trae cargo, 22 años, Tec de Monterrey, más de 40 países y la fundación del 16-5-2023 en la CDMX, y ya sale con el OK del PO", () => {
    const c = aboutContent("es");
    const h = c.sections.find((s) => s.id === "historia");
    const txt = h && h.kind === "story" ? h.paragraphs.join(" ") : "";
    for (const s of ["socia fundadora y directora", "Adrián Rodvar como socio fundador", "desde los 22 años", "Tecnológico de Monterrey", "más de 40 países", "16 de mayo de 2023", "Ciudad de México"]) expect(txt).toContain(s);
    expect(visibleAboutSections(c).some((s) => s.id === "historia")).toBe(true);
  });
});

describe("REQ-11262: Claudia y Adrián salen como socios fundadores, con foto, y se muestran con el texto aprobado", async () => {
  const { aboutContent, visibleAboutSections } = await import("./content");
  const { existsSync } = await import("node:fs");
  const { AUTHORS } = await import("@/blog/content/authors");
  it("REQ-11262: equipo con los dos socios fundadores y sus fotos en public/, visibles con el texto aprobado por el PO", () => {
    for (const lang of ["es", "en"]) {
      const c = aboutContent(lang);
      const eq = c.sections.find((s) => s.id === "equipo");
      const members = eq && eq.kind === "team" ? eq.members : [];
      expect(members.map((m) => m.name)).toEqual(["Claudia Leticia Rodríguez Laveaga", "Adrián Rodvar"]);
      expect(members.map((m) => m.role)).toEqual(["CEO & Founder", "Co-Founder & Growth Marketing Director"]);
      for (const m of members) expect(m.photo && existsSync(`public${m.photo}`)).toBe(true);
      // REQ-11841: trayectoria breve; el perfil de LinkedIn es el mismo del marcado y Claudia no lleva el suyo sin su OK
      expect(members.every((m) => m.trayectoria.length > 0 && m.trayectoria.length <= 90)).toBe(true);
      expect(members.map((m) => m.linkedin ?? null)).toEqual([null, AUTHORS.adrian.sameAs[0]]);
      expect(visibleAboutSections(c).some((s) => s.id === "equipo")).toBe(true);
      expect(visibleAboutSections(c).some((s) => s.id === "historia")).toBe(true);
    }
  });
});

describe("REQ-11792: misión y visión en /nosotros", () => {
  const de = (lang: string) => {
    const s = visibleAboutSections(aboutContent(lang)).find((x) => x.id === "proposito");
    return s && s.kind === "cards" ? s.cards : [];
  };
  it("REQ-11792: en español salen los textos literales que aprobó el PO", () => {
    expect(de("es")).toEqual([
      { title: "Misión", text: "Armar la experiencia de tus sueños en los destinos que elijas, con buenos itinerarios y guías locales." },
      { title: "Visión", text: "Ser la agencia mexicana a la que vuelves porque cada viaje queda armado a tu medida." },
    ]);
  });
  it("REQ-11792: los 6 idiomas muestran las dos tarjetas, cada uno con su texto y sin vocabulario prohibido", () => {
    const langs = ["es", "en", "pt", "fr", "de", "it"];
    for (const lang of langs) {
      expect(de(lang), lang).toHaveLength(2);
      expect(textsOf(de(lang)).filter((t) => PROHIBIDAS_SITIO.test(t)), lang).toEqual([]);
    }
    expect(new Set(langs.map((l) => de(l)[0].text)).size).toBe(langs.length);
  });
});
