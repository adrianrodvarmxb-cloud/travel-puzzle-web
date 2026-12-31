import { describe, expect, it } from "vitest";
import { validateDailyEntry, type DiarioCtx } from "./diario";
import { sampleDaily, sampleDailyEn, samplePost } from "./fixtures";
import { parsePost, type Post, type PostInput } from "./schema";
import { postMeta } from "./seo";
import { localizePost } from "./i18n";

const ctx: DiarioCtx = {
  today: "2026-11-07", existing: [], primeraPieza: true, b1FreeTours: false,
  knownPaths: new Set(["/tours", "/destinos/fr/paris", "/destinos/fr/paris/paseo-de-prueba"]),
  calendar: [{ id: "T-01", pillar: "europa", mix: "pago", term: "termino diario de prueba", catalog: "/tours" }],
};
const parsed = (o: Partial<PostInput>): Post => { const r = parsePost(samplePost(o)); if (!r.ok) throw new Error(r.error); return r.post; };
const problems = (o: Partial<PostInput>) => { const r = validateDailyEntry(sampleDaily(o), ctx); return r.ok ? [] : r.problems; };

describe("REQ-11608: títulos del blog en Google con la búsqueda primero", () => {
  it("REQ-11608: el <title> usa seoTitle si existe; si no, el título de siempre", () => {
    expect(postMeta(parsed({ seoTitle: "Pagar en China como turista 2026: tarjeta, QR o efectivo" })).title).toBe("Pagar en China como turista 2026: tarjeta, QR o efectivo");
    expect(postMeta(parsed({})).title).toBe(parsed({}).title);
  });
  it("REQ-11608: cada idioma usa su seoTitle y nunca hereda el del español", () => {
    const p = parsed({ seoTitle: "Título 2026 en español", en: sampleDailyEn({ seoTitle: "English title 2026" }) as never });
    expect(postMeta(localizePost(p, "en")!).title).toBe("English title 2026");
    const sinEn = parsed({ seoTitle: "Título 2026 en español", en: sampleDailyEn({ seoTitle: undefined }) as never });
    expect(postMeta(localizePost(sinEn, "en")!).title).toBe(sinEn.en!.title);
  });
  it("REQ-11608: el validador diario exige seoTitle en español y en cada idioma que venga", () => {
    expect(problems({})).toEqual([]);
    expect(problems({ seoTitle: undefined })).toContain("falta seoTitle (título para Google con la búsqueda primero, ≤ 60 caracteres)");
    expect(problems({ seoTitle: "¿Entrada diaria de prueba 2026?" }).join(" ")).toMatch(/pregunta/);
    expect(problems({ en: sampleDailyEn({ seoTitle: undefined }) as never }).join(" ")).toMatch(/falta seoTitle \(en\)/);
  });
});
