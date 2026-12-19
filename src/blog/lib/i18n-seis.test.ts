import { readFileSync } from "node:fs";
import { gunzipSync, gzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { postSchema } from "./schema";
import { BLOG_TRANSLATIONS, blogLabels, blogLangs, localizePost, pillarIn, postLangs, postsIn } from "./i18n";
import { pillarBySlug, PILLARS } from "./pillars";
import { formatDate } from "./dates";
import { dailyLangProblems } from "./diario-en";
import { sampleDaily, sampleDailyEn, sampleDailyLangs } from "./fixtures";
import { validateDailyEntry, FIXED_PATHS } from "./diario";

const daily = (o: Record<string, unknown> = {}) => postSchema.parse(sampleDaily(o));

describe("REQ-11520: el blog en portugués, francés, alemán e italiano", () => {
  it("REQ-11520: postLangs y blogLangs reportan los 6 idiomas cuando la entrada los tiene", () => {
    expect(postLangs(daily())).toEqual(["es", "en", "pt", "fr", "de", "it"]);
    expect(postLangs(daily({ pt: undefined, fr: undefined, de: undefined, it: undefined }))).toEqual(["es", "en"]);
    expect(blogLangs([daily({ fr: undefined }), daily({ slug: "otra", de: undefined })])).toEqual(["es", "en", "pt", "fr", "de", "it"]);
    expect(BLOG_TRANSLATIONS).toEqual(["en", "pt", "fr", "de", "it"]);
  });

  it("REQ-11520: localizePost arma cada idioma con su texto; sin versión propia, null (nunca el español)", () => {
    const p = daily({ pt: sampleDailyEn({ title: "Título em português", targetTerm: "termo pt" }), cover: { ...sampleDaily().cover!, credit: "Foto: Ana / Unsplash" } });
    const pt = localizePost(p, "pt")!;
    expect(pt.title).toBe("Título em português");
    expect(pt.cover?.credit).toBe("Foto: Ana / Unsplash");
    expect(localizePost(p, "fr")!.cover?.credit).toBe("Photo : Ana / Unsplash");
    expect(localizePost(daily({ it: undefined }), "it")).toBeNull();
    expect(postsIn([daily({ de: undefined })], "de")).toEqual([]);
    expect(localizePost(p, "xx")).toBeNull();
  });

  it("REQ-11520: rótulos, pilares y fechas en cada idioma", () => {
    expect(blogLabels("pt")).toMatchObject({ brief: "Em resumo", inLanguage: "pt-BR" });
    expect(blogLabels("fr")).toMatchObject({ brief: "En bref", inLanguage: "fr-FR" });
    expect(blogLabels("de")).toMatchObject({ brief: "Kurz gesagt", inLanguage: "de-DE" });
    expect(blogLabels("it")).toMatchObject({ brief: "In breve", inLanguage: "it-IT" });
    expect(blogLabels("xx").brief).toBe("En breve");
    for (const l of ["pt", "fr", "de", "it"]) for (const pl of PILLARS) expect(pillarIn(pl, l).h1, `${l} ${pl.slug}`).not.toBe(pl.h1);
    expect(pillarIn(pillarBySlug("china")!, "de").h1).toBe("Reisen nach China ab Mexiko");
    expect(formatDate("2026-12-01", "pt")).toBe("1 de dezembro de 2026");
    expect(formatDate("2026-12-01", "fr")).toBe("1er décembre 2026");
    expect(formatDate("2026-12-18", "de")).toBe("18. Dezember 2026");
    expect(formatDate("2026-12-18", "it")).toBe("18 dicembre 2026");
  });

  it("REQ-11520: el idioma del blog acepta los 6 idiomas del sitio", () => {
    const src = readFileSync("src/blog/server.ts", "utf8");
    expect(src).toContain('["es", "en", "pt", "fr", "de", "it"]');
  });
});

describe("REQ-11521: el agente diario publica en los 6 idiomas", () => {
  it("REQ-11521: el validador exige pt, fr, de e it con las mismas reglas que el inglés", () => {
    const p = daily({ pt: undefined });
    expect(dailyLangProblems(p, [], "pt")).toEqual(["falta la versión en portugués (pt)"]);
    const de = daily({ de: sampleDailyEn({ targetTerm: "de test", comoLoSabemos: "Nach Interviews mit Experten." }) });
    expect(dailyLangProblems(de, [], "de").join(" ")).toMatch(/alemán: «Woher wir das wissen» debe decir que se usó KI/);
    const it2 = daily({ it: sampleDailyEn({ targetTerm: "it test", datos: [], comoLoSabemos: sampleDailyLangs().it.comoLoSabemos }) });
    expect(dailyLangProblems(it2, [], "it").join(" ")).toMatch(/italiano: debe traducir los 1 datos/);
    for (const l of ["pt", "fr", "de", "it"] as const) expect(dailyLangProblems(daily(), [], l), l).toEqual([]);
  });

  it("REQ-11523: un idioma nuevo que falte no frena la publicación diaria; uno que venga mal, sí", () => {
    const ctx = { today: "2026-11-07", existing: [], knownPaths: new Set([...FIXED_PATHS, "/destinos/fr/paris"]), primeraPieza: true, b1FreeTours: false, calendar: [{ id: "T-01", pillar: "europa", mix: "pago" as const, term: "termino diario de prueba", catalog: "/tours" }] };
    const sin = validateDailyEntry(sampleDaily({ fr: undefined, de: undefined }), ctx);
    expect(sin.ok ? [] : sin.problems).toEqual([]);
    const mala = sampleDaily({ it: sampleDailyEn({ targetTerm: "it test", datos: [], comoLoSabemos: sampleDailyLangs().it.comoLoSabemos }) });
    const r = validateDailyEntry(mala, ctx);
    expect(r.ok ? [] : r.problems.join(" ")).toMatch(/italiano: debe traducir/);
  });

  it("REQ-11521: el workflow, la reserva y la guardia aceptan la entrada comprimida con gzip (tope de 65,535 del input)", () => {
    for (const f of [".github/workflows/blog-diario.yml", ".github/workflows/reserva-contenido.yml"]) expect(readFileSync(f, "utf8"), f).toContain('require("zlib").gunzipSync(b)');
    expect(readFileSync("src/scripts/guardia-publicacion.ts", "utf8")).toContain("gzipSync(Buffer.from(JSON.stringify(r.entrada))).toString(\"base64\")");
    const big = JSON.stringify(sampleDaily());
    const b64 = gzipSync(Buffer.from(big)).toString("base64");
    expect(gunzipSync(Buffer.from(b64, "base64")).toString("utf8")).toBe(big);
  });

  it("REQ-11521: el aviso a IndexNow tras publicar incluye la entrada en cada idioma", async () => {
    const { blogIndexNowUrls } = await import("./seo");
    const urls = blogIndexNowUrls(daily({ it: undefined }), "https://x.mx");
    expect(urls).toContain("https://x.mx/pt/blog/europa/entrada-diaria-de-prueba");
    expect(urls).not.toContain("https://x.mx/it/blog/europa/entrada-diaria-de-prueba");
  });

  it("REQ-11521: la guía del agente le pide escribir pt, fr, de e it y mandar la entrada con gzip", () => {
    const doc = readFileSync("docs/blog/agente-diario.md", "utf8");
    expect(doc).toMatch(/Versiones en portugués, francés, alemán e italiano \(REQ-11521/);
    expect(doc).toContain("gzip -9c docs/blog/entradas/{hoy}.json | base64 -w0");
  });
  it("REQ-11522: el humo de producción recorre el blog en portugués, francés, alemán e italiano", () => {
    const smoke = readFileSync("tests/smoke/pages.json", "utf8");
    for (const p of ["/pt/blog", "/fr/blog/europa/requisitos-para-entrar-a-europa-2026", "/de/blog", "/it/blog/europa/requisitos-para-entrar-a-europa-2026"]) expect(smoke, p).toContain(`"${p}"`);
  });
});
