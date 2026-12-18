/**
 * /tours, tarjetas y páginas de destino en los 6 idiomas del sitio (es, en, pt, fr, it, de).
 * Folios: REQ-11426 REQ-11528 (filtros y taxonomía en 6 idiomas) y REQ-11427 REQ-11528 (textos en 6 idiomas). El folio propio de este
 * frente se asigna el 21-12-2026 (congelamiento de folios hasta el 20-12).
 */
import { describe, expect, it } from "vitest";
import { priceLabelsFor, tourPriceLabel } from "./price-label";
import { priceStopLabel } from "./price-filter";
import { durationStopLabel, filtersCopy } from "./filters-copy";
import { operatedBy } from "./favorite";
import { experiencesCount } from "./catalog-name";
import { pickTranslation, translationLangs, withPickedTranslation } from "./translation-pick";
import { cardPrice } from "./experience-card";
import { formatChips } from "./format-chips";
import { formatDefs } from "@/taxonomy/lib/format-defs";
import { DEFAULT_DICTIONARY } from "@/taxonomy/data";
import { hubCopy } from "@/destinations/lib/hub-copy";
import { destinosHubCopy } from "@/destinations/lib/destinos-hub-copy";

const FX = { USD: 20.5, EUR: 21.4, date: "2026-12-16" };
const OTROS = ["pt", "fr", "it", "de"] as const;

describe("REQ-11427: precio de la tarjeta y del filtro en cada idioma", () => {
  it("REQ-11528 REQ-11427/REQ-11458: el rango de precio da los pesos sin «aprox.» en ningún idioma (Adri, 17-12: «solo Desde»)", () => {
    for (const l of ["es", "en", "pt", "fr", "it", "de"]) {
      expect(priceStopLabel(2000, true, 21.37, l)).toMatch(/· MXN \$[\d.,\s\u202f]+\+$/);
      expect(priceStopLabel(2000, true, 21.37, l)).not.toMatch(/aprox|approx|env\.|circa|ca\./);
    }
  });

  it("REQ-11528 REQ-11427: un tour en EUR del proveedor dice «aprox.» y la nota de cobro en el idioma", () => {
    for (const l of OTROS) {
      const x = tourPriceLabel(29, "EUR", FX, l, { providerId: "freetour" })!;
      expect(x.approx).not.toMatch(/^approx\./);
      expect(x.note).not.toBe(tourPriceLabel(29, "EUR", FX, "en", { providerId: "freetour" })!.note);
    }
    expect(tourPriceLabel(29, "EUR", FX, "de", { providerId: "freetour" })!.approx).toMatch(/^ca\. MXN/); // D4 de FREETOUR: la conversión se marca como aproximada
    expect(tourPriceLabel(29, "EUR", FX, "fr", { providerId: "freetour" })!.note).toContain("Facturé en EUR");
  });

  it("REQ-11528 REQ-11427: un tour cobrado en pesos dice «Equivale a» en el idioma (antes «Equivalent to» en pt/fr/it/de)", () => {
    expect(tourPriceLabel(102, "USD", FX, "de", { providerId: "tangol" })!.approx).toBe("Entspricht $102 USD");
    expect(tourPriceLabel(102, "USD", FX, "fr", { providerId: "tangol" })!.approx).toBe("Équivaut à $102 USD");
    expect(tourPriceLabel(102, "USD", FX, "pt", { providerId: "tangol" })!.approx).toBe("Equivale a $102 USD");
    expect(tourPriceLabel(102, "USD", FX, "it", { providerId: "tangol" })!.approx).toBe("Equivale a $102 USD");
    expect(tourPriceLabel(102, "USD", FX, "en", { providerId: "tangol" })!.approx).toBe("Equivalent to $102 USD");
    expect(tourPriceLabel(102, "USD", FX, "es", { providerId: "tangol" })!.approx).toBe("Equivale a $102 USD");
  });

  it("REQ-11528 REQ-11427: las etiquetas de las tarjetas de /tours y del inicio salen con el idioma de la página", () => {
    expect(priceLabelsFor([{ id: "a", price: 102, currency: "USD", providerId: "tangol" }], FX, "de").a.approx).toBe("Entspricht $102 USD");
  });

  it("REQ-11528 REQ-11427: sin tipo de cambio, la nota «pagadero en pesos» va en el idioma", () => {
    expect(tourPriceLabel(102, "USD", null, "pt", { providerId: "tangol" })!.note).toBe("Pagável em pesos mexicanos ao câmbio do dia.");
    expect(tourPriceLabel(102, "USD", null, "de", { providerId: "tangol" })!.note).toBe("Zahlbar in mexikanischen Pesos zum Tageskurs.");
  });

  it("REQ-11528 REQ-11427: la tarjeta de FREETOUR arma «Da circa MXN … · EUR …» con la abreviatura del idioma (D4)", () => {
    const label = tourPriceLabel(29, "EUR", FX, "it", { providerId: "freetour" })!;
    expect(cardPrice({ free: false, label }, "it")!.text).toMatch(/^Da circa MXN \$\S+ · EUR €29$/);
  });
});

describe("REQ-11426: filtros de /tours en cada idioma", () => {
  it("REQ-11528 REQ-11426: el tope del deslizador de duración dice «dias» en portugués (antes «31 días+»)", () => {
    expect(durationStopLabel(44640, "pt")).toBe("31 dias");
    expect(durationStopLabel(1440, "pt")).toBe("1 dia");
    expect(durationStopLabel(44640, "es")).toBe("31 días");
    expect(durationStopLabel(44640, "en")).toBe("31 days");
    expect(durationStopLabel(44640, "de")).toBe("31 Tage");
    expect(durationStopLabel(44640, "it")).toBe("31 giorni");
    expect(durationStopLabel(44640, "fr")).toBe("31 j");
  });

  it("REQ-11528 REQ-11426: el nombre accesible de la fila de chips existe en los 6 idiomas", () => {
    expect(new Set(["es", "en", ...OTROS].map((l) => filtersCopy(l).experienceType)).size).toBe(6);
  });

  it("REQ-11528 REQ-11426: los chips de tipo no repiten etiqueta en ningún idioma y ninguna cae al español fuera del español", () => {
    const defs = formatDefs(DEFAULT_DICTIONARY);
    const counts = Object.fromEntries(defs.map((d) => [d.slug, 3]));
    for (const l of ["es", "en", ...OTROS]) {
      const labels = formatChips(counts, l, defs).map((c) => c.label);
      expect(new Set(labels).size, `${l}: ${labels.join(", ")}`).toBe(labels.length);
    }
    const es = new Map(formatChips(counts, "es", defs).map((c) => [c.slug, c.label]));
    // Coinciden con el español solo donde el idioma usa la misma palabra (pt «Visita guiada», «Autoguiado», «Circuito»; «Tour»).
    const MISMA_PALABRA = new Set(["Tour", "Visita guiada", "Autoguiado", "Circuito"]);
    for (const l of OTROS) for (const c of formatChips(counts, l, defs)) {
      if (c.slug && es.get(c.slug) === c.label) expect(MISMA_PALABRA.has(c.label), `${l}/${c.slug}: ${c.label}`).toBe(true);
    }
  });
});

describe("REQ-11427: textos fijos de la tarjeta y del conteo", () => {
  it("REQ-11528 REQ-11427: la línea del operador va en el idioma", () => {
    expect(operatedBy(null, "pt")).toBe("Operado por um guia local");
    expect(operatedBy("Ana", "de")).toBe("Durchgeführt von einem lokalen Guide · Ana");
    expect(operatedBy(null, "es")).toBe("Operado por un guía local");
    expect(operatedBy(null, "en")).toBe("Run by a local guide");
  });

  it("REQ-11528 REQ-11427: «N experiencias» en los 6 idiomas", () => {
    expect(experiencesCount("257", "pt")).toBe("257 experiências");
    expect(experiencesCount("257", "fr")).toBe("257 expériences");
    expect(experiencesCount("257", "it")).toBe("257 esperienze");
    expect(experiencesCount("1", "de")).toBe("1 Erlebnis");
    expect(experiencesCount("2", "en")).toBe("2 experiences");
    expect(experiencesCount("1", "es")).toBe("1 experiencia");
  });
});

describe("REQ-11427: título del tour del catálogo en el idioma de la página con caída al español", () => {
  const tr = [
    { language: "es", title: "Tour por Buenos Aires" },
    { language: "en", title: "Buenos Aires tour" },
  ];
  it("REQ-11528 REQ-11427: sin traducción al alemán, la tarjeta toma el español (antes salía sin título)", () => {
    expect(pickTranslation(tr, "de")).toEqual([{ language: "es", title: "Tour por Buenos Aires" }]);
  });
  it("REQ-11528 REQ-11427: con traducción al idioma, esa", () => {
    expect(pickTranslation([...tr, { language: "pt", title: "Tour por Buenos Aires (pt)" }], "pt")[0].language).toBe("pt");
    expect(pickTranslation(tr, "en")[0].language).toBe("en");
  });
  it("REQ-11528 REQ-11427: sin español cae al inglés; un título vacío no cuenta", () => {
    expect(pickTranslation([{ language: "en", title: "X" }, { language: "es", title: " " }], "it")[0].language).toBe("en");
    expect(pickTranslation([], "fr")).toEqual([]);
  });
  it("REQ-11528 REQ-11427: la consulta pide el idioma, el español y el inglés, sin repetir", () => {
    expect(translationLangs("pt")).toEqual(["pt", "es", "en"]);
    expect(translationLangs("es")).toEqual(["es", "en"]);
  });
  it("REQ-11528 REQ-11427: la fila conserva una sola traducción (el transformador usa translations[0])", () => {
    expect(withPickedTranslation({ id: "1", translations: tr }, "fr").translations).toHaveLength(1);
  });
});

describe("REQ-11427: páginas de destino (hub, país y ciudad) en pt, fr, it y de", () => {
  const sample = (l: string) => {
    const k = hubCopy(l);
    return [k.home, k.destinos, k.destinosIntro, k.countryIntro("X"), k.cityFreeIntro("X", 2, 3), k.freeHeading("X"), k.freeLead, k.toursSubtitle,
      k.transfersSection, k.transfersSubtitle, k.faqTitle, ...k.faq("X", 2, 3).flatMap((f) => [f.q, f.a]), k.featured, k.cityCount(3), k.cityToursTitle("X")];
  };
  it("REQ-11528 REQ-11427: ningún texto de la ciudad cae al inglés", () => {
    const en = new Set(sample("en"));
    // Palabras que el idioma escribe igual que el inglés (fr «Destinations», it «Home», de «Transfers»).
    const IGUAL: Record<string, string[]> = { fr: ["Destinations"], it: ["Home"], de: ["Transfers"], pt: [] };
    for (const l of OTROS) for (const t of sample(l)) if (!IGUAL[l].includes(t)) expect(en.has(t), `${l}: ${t}`).toBe(false);
  });
  it("REQ-11528 REQ-11427: la categoría sigue «Free Puzzle» y la colección «La Primera Pieza»; nunca «Pieza libre» fuera del español", () => {
    for (const l of OTROS) {
      expect(hubCopy(l).freeSection).toBe("Free Puzzle (La Primera Pieza)");
      expect(sample(l).join(" ")).not.toMatch(/Pieza libre/);
    }
  });
  it("REQ-11528 REQ-11427: la frase de tarifa fija de grupos grandes (D2) va en todos los idiomas", () => {
    expect(hubCopy("pt").freeLead).toMatch(/tarifa fixa/);
    expect(hubCopy("fr").freeLead).toMatch(/tarif fixe/);
    expect(hubCopy("it").freeLead).toMatch(/tariffa fissa/);
    expect(hubCopy("de").freeLead).toMatch(/Festpreis/);
  });
  it("REQ-11528 REQ-11427: el español y el inglés no cambian", () => {
    expect(hubCopy("es").featured).toBe("Actividades destacadas");
    expect(hubCopy("en").featured).toBe("Featured activities");
    expect(hubCopy("xx")).toBe(hubCopy("en"));
  });
  it("REQ-11528 REQ-11427: /destinos (buscador, continentes) en los 6 idiomas", () => {
    const en = destinosHubCopy("en");
    for (const l of OTROS) {
      const c = destinosHubCopy(l);
      expect(c.topTitle).not.toBe(en.topTitle);
      expect(c.continents["america-norte"]).not.toBe(en.continents["america-norte"]);
    }
    expect(destinosHubCopy("pt").continents["america-sur"]).toBe("América do Sul");
  });
});
