// REQ-12431: la ficha de un viaje sale entera en el idioma de la visita. Fixture real de D1 (FCH-R8, 27-12-2026).
// npx vitest run src/ficha/lib/ficha-idiomas.test.ts
import { describe, expect, it } from "vitest";
import base from "../../../tests/fixtures/trips/tas-mys-01-malasia-esencial.json";
import fch from "../../../tests/fixtures/trips/fch-r8-traducciones.json";
import { importantInfoView } from "./conditions-view";
import { notasEnIdioma } from "./notas-idioma";
import type { FichaLang } from "./model";
import { withoutPriceDisclaimerNotes } from "./operator";
import { tripFichaModel, type TripFichaSource } from "./trip-input";

const source = (translations: unknown = fch.translations) => ({ trip: { ...base, ...fch.row, agencyId: "ag-fch" }, translations, agencyName: "Fantástica China" }) as unknown as TripFichaSource;
const modelo = (lang: FichaLang, tr?: unknown) => tripFichaModel(source(tr), { lang, env: {}, siteUrl: "https://travelpuzzle.com.mx" });
const notas = (lang: FichaLang) => importantInfoView(withoutPriceDisclaimerNotes(modelo(lang).notes), null, lang)!;

describe("REQ-12431: textos del viaje en el idioma de la ficha", () => {
  it.each(["en", "fr", "de"] as const)("REQ-12431: en %s salen traducidos itinerario, incluye, destacados, opciones, encuentro y notas", (lang) => {
    const f = modelo(lang), t = fch.translations[lang];
    expect(f.itinerary.map((d) => d.text)).toEqual(fch.row.itinerary.map((_, n) => t[`itinerary.${n}.text` as keyof typeof t].text));
    expect(f.itinerary[0].title).toBe(t["itinerary.0.title"].text);
    expect(f.includes).toContain(t["includes.0"].text);
    expect(f.excludes).toHaveLength(fch.row.excludes.length);
    expect(f.excludes).toContain(t["excludes.4"].text);
    expect(f.highlights).toEqual([0, 1, 2, 3].map((n) => t[`highlights.${n}` as keyof typeof t].text));
    expect(f.options[0].name).toBe(t["options.v0.name"].text);
    expect(f.meetingText).toContain(t["meetingPoints.0.instructions"].text);
    expect(f.notes.join("\n")).toContain(t.importantInfo.text.split("\n").at(-1));
    expect(JSON.stringify([f.itinerary, f.includes, f.excludes, f.highlights, f.notes, f.options])).not.toMatch(/Desayuno|Almuerzo|Paradas en talleres|Vuelos|Precio por persona/);
  });
  it("REQ-12431: las reglas que leen el español no cambian: mismos datos y mismas notas en los 4 idiomas", () => {
    const es = modelo("es");
    for (const lang of ["en", "fr", "de"] as const) {
      const f = modelo(lang);
      expect(f.facts.languages).toEqual(es.facts.languages);
      expect(f.facts.schedule).toEqual(es.facts.schedule);
      expect(f.includes).toHaveLength(es.includes.length);
      expect(notas(lang).notes.length + (notas(lang).fine?.length ?? 0)).toBe(notas("es").notes.length + (notas("es").fine?.length ?? 0));
      expect(f.notes.join("\n")).not.toMatch(/Fantástica China|USD-RMB/);
    }
  });
  it("REQ-12431: sin traducción, o con un texto sin traducir, queda el español; en español nada cambia", () => {
    expect(modelo("pt").includes).toEqual(modelo("es").includes);
    expect(modelo("en", { en: { "includes.0": { text: "Transfers" } } }).includes.slice(0, 2)).toEqual(["Transfers", fch.row.includes[1]]);
    expect(modelo("es").notes).toHaveLength(10);
  });
  it("REQ-12431: si la traducción partió los renglones distinto sale completa; una oración de precio se quita también en la traducción", () => {
    expect(notasEnIdioma(["Uno.", "Dos."], ["One. Two."])).toEqual(["One. Two."]);
    expect(notasEnIdioma(["Trae pasaporte. El operador puede ajustar el precio."], ["Apportez le passeport. L'opérateur peut ajuster le prix."])).toEqual(["Apportez le passeport."]);
  });
});
