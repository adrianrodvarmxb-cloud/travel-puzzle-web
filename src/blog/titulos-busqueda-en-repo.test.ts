import { describe, expect, it } from "vitest";
import diario from "./content/diario.json";
import { tituloBusquedaProblems } from "@/seo/lib/titulo-busqueda";

type Textos = { slug: string; seoTitle?: string } & Partial<Record<"en" | "pt" | "fr" | "de" | "it", { seoTitle?: string }>>;

describe("REQ-11584: las entradas ya publicadas también llevan la búsqueda primero en Google (regla de REQ-11608)", () => {
  for (const lang of ["es", "en", "pt", "fr", "de", "it"] as const) {
    it(`REQ-11584: cada entrada publicada cumple la regla en «${lang}» y ningún título se repite`, () => {
      const titulos = (diario as Textos[]).filter((e) => lang === "es" || e[lang]).map((e) => ({ slug: e.slug, t: lang === "es" ? e.seoTitle : e[lang]!.seoTitle }));
      expect(titulos.flatMap(({ slug, t }) => tituloBusquedaProblems(t, lang).map((p) => `${slug}: ${p}`))).toEqual([]);
      expect(new Set(titulos.map((x) => x.t)).size).toBe(titulos.length);
    });
  }
});
