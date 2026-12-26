import { describe, expect, it } from "vitest";
import { AVISO_J } from "@/legal/lib/traducciones/aviso";
import { FAQ_IDIOMAS, faltantes, faqTopics, helpCopy } from "@/help/lib/faq";
import { GUARANTEE_1711, GUARANTEE_L, guaranteesBlockView } from "./guarantees";
import { NO_SHOW_G } from "@/legal/lib/no-show";
import { FAQ_LEGEND_K } from "./closing-view";
import { PROVIDER_GUARANTEES, providerGuaranteesFor } from "./provider-guarantees";
import { IDIOMAS_TRADUCIDOS_FICHA, avisoJ, textoLegalEn, traduccionesFaltantes } from "./textos-idiomas";

const LEGALES = [...Object.values(GUARANTEE_L), ...Object.values(GUARANTEE_1711), NO_SHOW_G, FAQ_LEGEND_K,
  ...Object.values(PROVIDER_GUARANTEES).flatMap((xs) => xs.map((x) => x.text.es))];

// Una ficha mínima de tour con costo cobrado por Travel Puzzle (lleva §L «tour con costo», excursión y no-show §G).
const tour = (lang: string) => ({
  provider: "tangol", section: "experiencias", lang,
  taxonomy: { tipo: { slug: "excursion-dia", label: "x" } }, price: { amount: 100, currency: "USD" },
  booking: { chargedBy: "travelpuzzle" },
}) as unknown as Parameters<typeof guaranteesBlockView>[0];

describe("REQ-11427: preguntas frecuentes y garantías en cada idioma, con la cláusula del español (REQ-10638)", () => {
  it("REQ-11427: cada texto legal de la ficha tiene traducción en en/pt/fr/it/de atada a su español vigente", () => {
    expect(traduccionesFaltantes()).toEqual([]);
    for (const es of LEGALES) {
      for (const lang of IDIOMAS_TRADUCIDOS_FICHA) {
        const t = textoLegalEn(es, lang);
        expect(t.traducido, `${es.slice(0, 30)} (${lang})`).toBe(true);
        expect(t.text).not.toBe(es);
      }
    }
  });

  it("REQ-11427: en español sale el texto literal; si el español cambia sin rehacer la traducción, sale el español", () => {
    expect(textoLegalEn(GUARANTEE_L.boletos, "es")).toEqual({ text: GUARANTEE_L.boletos, lang: "es", traducido: false });
    const cambiado = GUARANTEE_L.boletos + " Texto nuevo.";
    expect(textoLegalEn(cambiado, "fr")).toEqual({ text: cambiado, lang: "es", traducido: false });
  });

  it("REQ-11427: el bloque de Garantías sale traducido con la leyenda §J literal del idioma; en español, sin leyenda", () => {
    const de = guaranteesBlockView(tour("de"));
    expect(de.heading).toBe("Garantien");
    expect(de.items.map((i) => i.lang)).toEqual(["de", "de"]);
    expect(de.items[0].text).toMatch(/erstatten wir 100 %/);
    expect(de.noShow?.lang).toBe("de");
    expect(de.aviso?.text).toBe(AVISO_J.de);
    expect(de.aviso?.href).toBe("/terminos");
    const es = guaranteesBlockView(tour("es"));
    expect(es.items[0].text).toBe(GUARANTEE_L.tourConCosto);
    expect(es.noShow?.text).toBe(NO_SHOW_G);
    expect(es.aviso).toBeNull();
    expect(guaranteesBlockView(tour("en")).items[0].text).toMatch(/^Final price/);
  });

  it("REQ-11822: la garantía no promete horas de cancelación en ningún idioma: manda el plazo de la ficha", () => {
    for (const lang of ["es", "en", "pt", "fr", "it", "de"] as const) {
      const texto = guaranteesBlockView(tour(lang)).items[0];
      expect(texto.lang ?? "es").toBe(lang);
      expect(texto.text).not.toMatch(/24|48/);
      expect(texto.text).toMatch(/100 %/);
    }
  });

  it("REQ-11427: las garantías de cada proveedor salen en pt/fr/it/de; en inglés, las de su tabla", () => {
    const it_ = providerGuaranteesFor({ providerId: "cmw1i6ny60000psp7qpewtc21", lang: "it" });
    expect(it_[0]).toMatchObject({ id: "proveedor-reembolso", lang: "it" });
    expect(it_[0].text).toMatch(/pesos messicani/);
    expect(providerGuaranteesFor({ providerId: "cmw1i6ny60000psp7qpewtc21", lang: "en" })[0].text).toBe(PROVIDER_GUARANTEES["cmw1i6ny60000psp7qpewtc21"][0].text.en);
  });

  it("REQ-11427: el centro de ayuda tiene sus preguntas y textos en los 6 idiomas, con los mismos ids y enlaces", () => {
    const ids = (lang: string) => faqTopics(lang).flatMap((t) => t.items.map((i) => i.id));
    for (const lang of FAQ_IDIOMAS) expect(ids(lang)).toEqual(ids("es"));
    for (const lang of ["pt", "fr", "it", "de"] as const) {
      expect(faltantes(lang)).toEqual([]);
      const es = faqTopics("es").flatMap((t) => t.items);
      const tr = faqTopics(lang).flatMap((t) => t.items);
      tr.forEach((i, n) => { expect(i.q).not.toBe(es[n].q); expect(i.a).not.toBe(es[n].a); expect(i.link?.href).toBe(es[n].link?.href); });
      expect(helpCopy(lang).title).not.toBe(helpCopy("en").title);
    }
    expect(faqTopics("de")[0].items[0].q).toBe("Wie buche ich eine Tour?");
    expect(faqTopics("xx")).toBe(faqTopics("en"));
  });

  it("REQ-11427: la leyenda §J sale en en/pt/fr/it/de y no en español", () => {
    expect(avisoJ("es", "/terminos")).toBeNull();
    for (const lang of IDIOMAS_TRADUCIDOS_FICHA) expect(avisoJ(lang, "/terminos")?.text).toBe(AVISO_J[lang]);
  });
});
