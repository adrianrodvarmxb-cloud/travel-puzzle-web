import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { TERMINOS } from "../terminos";
import { PRIVACIDAD_INTEGRAL } from "../privacidad";
import { politicaCookiesVigente } from "../cookies";
import { toBlocks } from "../blocks";
import { AVISO_J, AVISO_J_ES, IDIOMAS_TRADUCIDOS, huella, traduccionesViejas, versionTraducida, type DocumentoLegal, type TraduccionesIdioma } from "./index";
import { EN } from "./en";
import { PT } from "./pt";
import { FR } from "./fr";
import { DE } from "./de";
import { IT } from "./it";

const TODAS: Record<string, TraduccionesIdioma> = { en: EN, pt: PT, fr: FR, de: DE, it: IT };
const ESPANOL: Record<DocumentoLegal, string> = {
  terminos: TERMINOS,
  privacidad: PRIVACIDAD_INTEGRAL,
  cookies: politicaCookiesVigente(new Date().toISOString().slice(0, 10))!.texto,
};
const forma = (markup: string) => toBlocks(markup).map((b) => (b.type === "list" ? `list:${b.items.length}` : b.type));

describe("REQ-10802 · traducciones de cortesía con §J", () => {
  it("REQ-10802: el §J en español es el texto literal del dictamen (punto 18)", () => {
    expect(AVISO_J_ES).toBe("Aviso legal: Esta traducción se proporciona únicamente para comodidad informativa del usuario. La versión jurídicamente vinculante es la redactada en idioma español, la cual prevalecerá en caso de cualquier discrepancia o diferencia de interpretación, rigiéndose por las leyes federales de los Estados Unidos Mexicanos.");
  });

  it("REQ-10802: hay §J en en/pt/fr/de/it y cada uno dice que prevalece el español y rigen las leyes de México", () => {
    expect([...IDIOMAS_TRADUCIDOS].sort()).toEqual(["de", "en", "fr", "it", "pt"]);
    const espanol = { en: /Spanish/, pt: /espanhola/, fr: /espagnole/, de: /spanischer/, it: /spagnola/ } as const;
    const mexico = { en: /United Mexican States/, pt: /Estados Unidos Mexicanos/, fr: /États-Unis mexicains/, de: /Vereinigten Mexikanischen Staaten/, it: /Stati Uniti Messicani/ } as const;
    for (const l of IDIOMAS_TRADUCIDOS) {
      expect(AVISO_J[l]).toMatch(espanol[l]);
      expect(AVISO_J[l]).toMatch(mexico[l]);
    }
  });

  it("REQ-10802: una versión traducida vigente trae el §J de su idioma (inicio y pie los pone LegalPage con este texto)", () => {
    for (const l of IDIOMAS_TRADUCIDOS) for (const doc of Object.keys(ESPANOL) as DocumentoLegal[]) {
      const v = versionTraducida(doc, l, ESPANOL[doc], TODAS[l]);
      if (!v) continue; // traducción vieja: la cubre el test de abajo
      expect(v.aviso).toBe(AVISO_J[l]);
      expect(v.lang).toBe(l);
      expect(v.title.length).toBeGreaterThan(3);
    }
  });

  it("REQ-10802: español, idioma desconocido o sin traducción: null (se muestra el español)", () => {
    expect(versionTraducida("terminos", "es", TERMINOS, EN)).toBeNull();
    expect(versionTraducida("terminos", "ja", TERMINOS, EN)).toBeNull();
    expect(versionTraducida("terminos", "en", TERMINOS, null)).toBeNull();
  });

  it("REQ-10802: si el español cambió después de traducir, nunca se muestra la traducción vieja", () => {
    expect(versionTraducida("terminos", "en", TERMINOS + "\nCláusula nueva.", EN)).toBeNull();
    expect(traduccionesViejas({ ...ESPANOL, cookies: "otro" }, TODAS)).toEqual(expect.arrayContaining(["en/cookies", "it/cookies"]));
  });

  it("REQ-10802: cada traducción vigente tiene la misma estructura que el español y conserva los datos que no se traducen", () => {
    const fijos = [/info@travelpuzzle\.com\.mx/g, /6635-2023/g, /0410005dffc63/g, /NOM-010-TUR-2001/g, /tp_cart/g, /\b\d{1,3} ?%/g];
    for (const l of IDIOMAS_TRADUCIDOS) for (const doc of Object.keys(ESPANOL) as DocumentoLegal[]) {
      const es = ESPANOL[doc];
      const tr = TODAS[l][doc];
      if (tr.fuente !== huella(es)) {
        expect(versionTraducida(doc, l, es, TODAS[l])).toBeNull();
        continue;
      }
      expect(forma(tr.texto), `${l}/${doc}`).toEqual(forma(es));
      for (const re of fijos) expect((tr.texto.match(re) ?? []).length, `${l}/${doc} ${re}`).toBeGreaterThanOrEqual((es.match(re) ?? []).length);
    }
  });

  it("REQ-10802: el texto traducido no trae Markdown extra ni el §J dentro (lo pone la página)", () => {
    for (const l of IDIOMAS_TRADUCIDOS) for (const doc of Object.keys(ESPANOL) as DocumentoLegal[]) {
      const t = TODAS[l][doc].texto;
      expect(t).not.toMatch(/\*\*|\]\(|^#### /m);
      expect(t).not.toContain(AVISO_J[l].slice(0, 40));
    }
  });

  it("REQ-10802: los módulos de traducción no se editan a mano sin su huella (cada archivo declara su fuente)", () => {
    for (const l of IDIOMAS_TRADUCIDOS) {
      const src = readFileSync(new URL(`./${l}.ts`, import.meta.url), "utf8");
      expect(src.match(/fuente: "[0-9a-f]{8}"/g)?.length).toBe(3);
    }
  });
});

// REQ-10632: firma del PO (14-11-2026): T&C traducidos a cada idioma disponible en la página, con la cláusula de que
// la única versión con validez legal es la española. Ejerce la misma ruta que usa la página (legalEnIdioma → cargar → versionTraducida).
describe("REQ-10632 · T&C en cada idioma de la página con la cláusula del español", () => {
  it("REQ-10632: en cada idioma del sitio distinto del español, /terminos sale traducido y al día, con el aviso de que prevalece el español", async () => {
    const { LOCALES } = await import("@/i18n/lib/locales");
    const { legalEnIdioma } = await import("@/legal/traduccion");
    const otros = LOCALES.filter((l) => l !== "es");
    expect([...otros].sort()).toEqual([...IDIOMAS_TRADUCIDOS].sort()); // ningún idioma de la página se queda sin T&C
    const espanol = { en: /Spanish/, pt: /espanhola/, fr: /espagnole/, de: /spanischer/, it: /spagnola/ } as const;
    for (const l of otros) {
      const { version } = await legalEnIdioma("terminos", TERMINOS, { lang: async () => l });
      expect(version, `${l}: T&C traducidos y al día con el español vigente`).not.toBeNull();
      expect(version!.lang).toBe(l);
      expect(version!.markup).not.toBe(TERMINOS);
      expect(version!.aviso).toBe(AVISO_J[l as keyof typeof espanol]);
      expect(version!.aviso).toMatch(espanol[l as keyof typeof espanol]);
    }
    // En español no hay aviso: es la versión que vale.
    expect((await legalEnIdioma("terminos", TERMINOS, { lang: async () => "es" })).version).toBeNull();
  });
});
