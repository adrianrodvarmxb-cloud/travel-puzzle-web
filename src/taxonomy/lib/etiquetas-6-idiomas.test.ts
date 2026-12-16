import { describe, expect, it } from "vitest";
import { LOCALES } from "@/i18n/lib/locales";
import {
  ATRIBUTOS_FILTRO, ATRIBUTO_FACETA_LABEL, ATRIBUTO_LABEL, FORMATOS_FILTRO, FORMATO_CARD_LABEL, FORMATO_LABEL, TEMAS_FILTRO, TEMA_LABEL,
  etiquetaEn, facetOptions, formatoCardLabel, formatoLabel, formatoOptions,
} from "./filters";
import { defLabel, formatDefs } from "./format-defs";
import { DEFAULT_DICTIONARY as dictionary } from "../data";
const DEFAULT_DICTIONARY_TERMS = dictionary.terminos as unknown[];
import { OTHER_FORMAT_LABELS, categoryLabel } from "@/tours/lib/experience-card";
import { filtersCopy } from "@/tours/lib/filters-copy";
import { durationLabel } from "@/tours/lib/duration";
import { nombreTermino, otrosIdiomas } from "./terminos-idiomas";
import { taxonomyBlock } from "./block";
import { formatChips } from "@/tours/lib/format-chips";

const TABLAS = { FORMATO_LABEL, FORMATO_CARD_LABEL, ATRIBUTO_FACETA_LABEL, TEMA_LABEL, ATRIBUTO_LABEL, OTHER_FORMAT_LABELS } as const;
const OTROS = ["pt", "fr", "it", "de"] as const;

describe("REQ-11426: taxonomía (categorías y filtros) en los 6 idiomas del sitio (REQ-10631)", () => {
  it("REQ-11426: cada etiqueta de cada tabla trae es, en, pt, fr, it y de, sin vacíos", () => {
    for (const [nombre, tabla] of Object.entries(TABLAS)) {
      for (const [slug, l] of Object.entries(tabla)) {
        for (const lang of LOCALES) expect((l as Record<string, string>)[lang]?.trim(), `${nombre}.${slug}.${lang}`).toBeTruthy();
      }
    }
  });

  it("REQ-11426: pt/fr/it/de ya no caen al inglés (salvo marca o palabra igual a propósito)", () => {
    const iguales = new Set(["Free Puzzle", "Tour", "Online", "Transfer", "Wellness", "Tickets", "Sport", "Aventura", "Nature", "Sports"]);
    for (const tabla of Object.values(TABLAS)) {
      for (const l of Object.values(tabla) as Record<string, string>[]) {
        for (const lang of OTROS) if (!iguales.has(l[lang])) expect(l[lang], `${l.es} (${lang})`).not.toBe(l.en);
      }
    }
  });

  it("REQ-11426: el español y el inglés no cambian", () => {
    expect(formatoLabel("excursion-dia", "es")).toBe("Excursión de un día");
    expect(formatoLabel("excursion-dia", "en")).toBe("Day trip");
    expect(formatoCardLabel("entradas", "es")).toBe("Boletos");
    expect(formatoCardLabel("entradas", "en")).toBe("Tickets");
  });

  it("REQ-11426: cada función de etiqueta usa el idioma pedido y cae al inglés si es desconocido", () => {
    expect(formatoLabel("excursion-dia", "de")).toBe("Tagesausflug");
    expect(formatoCardLabel("entradas", "pt")).toBe("Ingressos");
    expect(categoryLabel("crucero", "fr")).toBe("Croisière");
    expect(categoryLabel("visita-guiada", "it")).toBe("Visita guidata");
    expect(etiquetaEn({ es: "x", en: "y" }, "pt")).toBe("y");
    expect(etiquetaEn(TEMA_LABEL.gastronomia, "xx")).toBe("Food & drink");
  });

  it("REQ-11426: temas y atributos del filtro de /tours salen en el idioma de la página", () => {
    const temas = facetOptions(TEMAS_FILTRO, TEMA_LABEL, { naturaleza: 3 }, [], "fr");
    expect(temas).toEqual([{ slug: "naturaleza", label: "Nature", count: 3 }]);
    const atrib = facetOptions(ATRIBUTOS_FILTRO, ATRIBUTO_LABEL, { barco: 2 }, [], "de");
    expect(atrib[0].label).toBe("Mit dem Boot");
  });

  it("REQ-11426: los tipos del diccionario (chips y filtro) traen pt/fr/it/de del código y es/en del diccionario", () => {
    const defs = formatDefs(dictionary);
    expect(defs.length).toBeGreaterThan(0);
    for (const d of defs) {
      for (const lang of OTROS) {
        expect(d.largo[lang], `${d.slug}.largo.${lang}`).toBeTruthy();
        expect(d.corto[lang], `${d.slug}.corto.${lang}`).toBeTruthy();
      }
    }
    const exc = defs.find((d) => d.slug === "excursion-dia")!;
    expect(defLabel(exc.corto, "it")).toBe("Gita di un giorno");
    expect(formatoOptions({ "excursion-dia": 4 }, [], "pt", defs)).toEqual([{ slug: "excursion-dia", label: "Excursão de um dia", count: 4 }]);
    const chips = formatChips({ "excursion-dia": 4 }, "de", defs);
    expect(chips.map((c) => c.label)).toContain("Tagesausflug");
  });

  it("REQ-11426: títulos de las secciones del filtro y rangos de duración en los 6 idiomas", () => {
    for (const lang of LOCALES) {
      const c = filtersCopy(lang);
      expect(c.experienceType && c.theme && c.gettingAround, lang).toBeTruthy();
      expect(durationLabel("short", lang), lang).toBeTruthy();
    }
    expect(filtersCopy("de").theme).toBe("Thema");
    expect(durationLabel("long", "pt")).toBe("Mais de 4 h");
    expect(durationLabel("long", "es")).toBe("Más de 4 h");
  });

  it("REQ-11426: los formatos filtrables son los de siempre (no se agregan ni se quitan)", () => {
    expect(Object.keys(FORMATO_LABEL)).toEqual([...FORMATOS_FILTRO]);
  });

  it("REQ-11426: el bloque de la tarjeta y la ficha (tipo, temas y atributos) sale en pt/fr/it/de", () => {
    const clase = { formato: "excursion-dia", temas: ["aventura", "montana-senderismo"], atributos: ["dia-completo", "medio:a-pie", "privado"] } as const;
    const labels = (lang: string) => {
      const b = taxonomyBlock({ ...clase, temas: [...clase.temas], atributos: [...clase.atributos] }, { proveedor: "tangol", lang });
      return [b.tipo?.label, ...b.temas.map((t) => t.label), ...b.atributos.map((a) => a.label)];
    };
    expect(labels("fr")).toEqual(["Excursion d’une journée", "Aventure", "Montagne et randonnée", "Journée complète", "À pied", "Privé"]);
    expect(labels("de")).toEqual(["Tagesausflug", "Abenteuer", "Berge & Wandern", "Ganztägig", "Zu Fuß", "Privat"]);
    expect(labels("es")).toEqual(["Excursión de un día", "Aventura", "Montaña y senderismo", "Día completo", "A pie", "Privado"]);
  });

  it("REQ-11426: los términos visibles del diccionario (temas activos y atributos activos o de la decisión 11) tienen pt/fr/it/de", () => {
    const visibles = (DEFAULT_DICTIONARY_TERMS as { eje: string; slug: string; estado: string; valores?: { slug: string }[] }[])
      .filter((t) => (t.eje === "tema" && t.estado !== "retirado" && t.estado !== "descartado") || (t.eje === "atributo" && (t.estado === "activo" || ["con-traslado", "cancelacion-gratis", "favorito"].includes(t.slug))));
    const sinNombre = ["calificacion", "medio"]; // la calificación nunca es etiqueta; «medio» se pinta por sus valores
    for (const t of visibles) {
      if (sinNombre.includes(t.slug)) { for (const v of t.valores ?? []) expect(otrosIdiomas("atributo", v.slug), v.slug).toBeTruthy(); continue; }
      expect(otrosIdiomas(t.eje, t.slug), `${t.eje}:${t.slug}`).toBeTruthy();
    }
    expect(nombreTermino("tema", "inexistente", { termino_es: "X", termino_en: "Y" }, "it")).toBe("Y");
  });
});
