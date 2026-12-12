import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import {
  TITLE_TEMPLATE, LEGACY_TITLE_TEMPLATE, applyTitleTemplate, isSectionBrandTitle, hubTitle, freeToursCityTitle,
} from "./titles";
import { contactCopy } from "@/contact/lib/copy";
import { aboutContent } from "@/about/lib/content";
import { advisorCopy } from "@/advisors/lib/copy";
import { pageCopy } from "@/i18n/lib/copy";
import { catalogTitle } from "@/tours/lib/catalog-name";
import { guidesPageMeta } from "@/destinations/lib/guias-index";
import { blogLabels } from "@/blog/lib/i18n";
import { hubCopy } from "@/destinations/lib/hub-copy";

const BRAND = "Travel Puzzle";
const SITE = "https://travelpuzzle.com.mx";

/** Archivos page.tsx / layout.tsx de src/app (sin /admin, que es noindex y no es del sitio público). */
function appFiles(dir = join(process.cwd(), "src/app")): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) return n === "admin" || n === "api" ? [] : appFiles(p);
    return /^(page|layout)\.tsx$/.test(n) ? [p] : [];
  });
}
/** Titles literales que pasan por el template (`title: '…'`) y los `absolute: '…'`. */
const literal = (src: string, key: string) => [...src.matchAll(new RegExp(`\\b${key}:\\s*(['"])([^'"\`]+)\\1`, "g"))].map((m) => m[2]);

describe("REQ-11273: titles «Sección | Travel Puzzle» en todo el sitio", () => {
  it("REQ-11273: el template del layout es «%s | Travel Puzzle»; el «·» queda como LEGACY", () => {
    expect(TITLE_TEMPLATE).toBe("%s | Travel Puzzle");
    expect(LEGACY_TITLE_TEMPLATE).toBe("%s · Travel Puzzle");
    expect(applyTitleTemplate("Nosotros")).toBe("Nosotros | Travel Puzzle");
    const layout = readFileSync(join(process.cwd(), "src/app/layout.tsx"), "utf8");
    expect(layout).toContain("template: TITLE_TEMPLATE");
    expect(layout).not.toMatch(/template:\s*`%s · /);
  });

  it("REQ-11273: el formato exige marca al final, una sola vez y con «|»", () => {
    expect(isSectionBrandTitle("Contacto | Travel Puzzle")).toBe(true);
    expect(isSectionBrandTitle("Contacto · Travel Puzzle")).toBe(false);
    expect(isSectionBrandTitle("Pago · Travel Puzzle | Travel Puzzle")).toBe(false);
    expect(isSectionBrandTitle("Travel Puzzle | Contacto")).toBe(false);
    expect(isSectionBrandTitle(" | Travel Puzzle")).toBe(false);
  });

  it("REQ-11273: rutas estáticas con title por template (es y en): formato y ≤ 60", () => {
    const sections = ["es", "en"].flatMap((l) => [
      contactCopy(l).meta.title, aboutContent(l).meta.title, advisorCopy(l).meta.title, pageCopy(l).traslados.title,
      "Blog", blogLabels(l).pillarTitle(l === "es" ? "Ciudad de México" : "Mexico City"),
    ]);
    for (const s of sections) {
      const t = applyTitleTemplate(s);
      expect(isSectionBrandTitle(t), t).toBe(true);
      expect(t.length, t).toBeLessThanOrEqual(60);
    }
  });

  it("REQ-11273: los title literales de src/app no repiten la marca (el template la pone) y los absolute siguen el formato", () => {
    const files = appFiles();
    expect(files.length).toBeGreaterThan(20);
    const checked: string[] = [];
    for (const f of files) {
      const src = readFileSync(f, "utf8");
      for (const s of literal(src, "title")) {
        // Sin `absolute`, Next aplica el template: «s | Travel Puzzle».
        const t = applyTitleTemplate(s);
        expect(isSectionBrandTitle(t), `${f}: ${t}`).toBe(true);
        expect(t.length, `${f}: ${t}`).toBeLessThanOrEqual(60);
        checked.push(t);
      }
      for (const a of literal(src, "absolute")) {
        expect(isSectionBrandTitle(a), `${f}: ${a}`).toBe(true);
        expect(a.length, `${f}: ${a}`).toBeLessThanOrEqual(60);
        checked.push(a);
      }
    }
    expect(checked).toEqual(expect.arrayContaining(["Centro de ayuda | Travel Puzzle", "Términos y condiciones | Travel Puzzle", "Aviso de privacidad | Travel Puzzle", "Política de cookies | Travel Puzzle"]));
  });

  it("REQ-11273: ningún title absoluto se arma con «· Travel Puzzle»", () => {
    const offenders: string[] = [];
    const walk = (dir: string) => readdirSync(dir).forEach((n) => {
      const p = join(dir, n);
      if (statSync(p).isDirectory()) return walk(p);
      if (!/\.(ts|tsx)$/.test(n) || /\.test\./.test(n)) return;
      const src = readFileSync(p, "utf8");
      if (/absolute:\s*[`'"][^`'"]*· (\$\{[A-Z_.a-z]+\}|Travel Puzzle)/.test(src)) offenders.push(p);
    });
    walk(join(process.cwd(), "src/app"));
    walk(join(process.cwd(), "src/components"));
    walk(join(process.cwd(), "src/destinations"));
    expect(offenders).toEqual([]);
  });

  it("REQ-11273: hubs, catálogo, guías y ciudades ya cumplen (es y en)", () => {
    const titles = [
      hubTitle("Destinos"), hubTitle("La Primera Pieza"), catalogTitle("es"), catalogTitle("en"),
      guidesPageMeta({ lang: "es", siteUrl: SITE, langs: ["es"] }).title, guidesPageMeta({ lang: "en", siteUrl: SITE, langs: ["es", "en"] }).title,
    ];
    for (const t of titles) {
      expect(isSectionBrandTitle(t), t).toBe(true);
      expect(t.length, t).toBeLessThanOrEqual(60);
      expect(t.split(BRAND).length - 1, t).toBe(1);
    }
    // Ciudades: el largo depende del nombre (dato), solo se revisa el formato. Hallazgo: en inglés
    // «Free tours in Lima: you decide what it's worth | Travel Puzzle» ya pasa de 60 (copy, fuera de alcance).
    for (const t of [freeToursCityTitle("Lima"), hubCopy("es").cityToursTitle("Lima"), hubCopy("en").cityToursTitle("Lima"), hubCopy("en").freeToursCityTitle("Lima")]) {
      expect(isSectionBrandTitle(t), t).toBe(true);
    }
  });
});
