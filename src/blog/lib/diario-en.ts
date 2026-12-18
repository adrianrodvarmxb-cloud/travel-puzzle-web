/**
 * REQ-3452 (gate B2, REQ-3339): reglas de la versión en inglés de una entrada del blog diario. Puro.
 * Misma estructura que la española (secciones, datos, tabla, fotos), los mismos enlaces internos y «How we know» con AI.
 * REQ-11521: las mismas reglas para pt, fr, de e it (dailyLangProblems); los avisos llevan el nombre del idioma.
 */
import type { Post, PostEn } from "./schema";
import { wordCount } from "./schema";
import { inlineLinks, plainText } from "./inline";
import { termConflicts } from "./terms";

const EN_PROHIBIDAS = /FREETOUR|free\s*tour\.com/i;
const internal = (texts: string[]) => new Set(texts.flatMap((t) => inlineLinks(t)).map((l) => l.href.split(/[?#]/)[0].replace(/\/+$/, "") || "/").filter((h) => h.startsWith("/")));
const esTexts = (p: Post) => [p.enBreve, p.entrada, ...p.sections.flatMap((s) => [s.answer, ...s.body, ...(s.list ?? [])]), ...(p.datos ?? []).map((d) => d.text), ...(p.faq ?? []).map((f) => f.a)];
const enTexts = (e: PostEn) => [e.enBreve, e.entrada, ...e.sections.flatMap((s) => [s.answer, ...s.body, ...(s.list ?? [])]), ...(e.datos ?? []).map((d) => d.text), ...(e.faq ?? []).map((f) => f.a)];

type Lang = "en" | "pt" | "fr" | "de" | "it";
// REQ-11521: nombre del idioma en los avisos, rótulo de «En breve», cómo se dice IA y lo que no se puede afirmar.
const RULES: Record<Lang, { name: string; brief: string; how: string; iaWord: string; ai: RegExp; noAfirmar: RegExp }> = {
  en: { how: "«How we know»", iaWord: "AI", name: "inglés", brief: "«In short»", ai: /(?<!\p{L})AI(?!\p{L})|artificial intelligence/iu, noAfirmar: /interview|approved by|reviewed by/i },
  pt: { how: "«Como sabemos»", iaWord: "IA", name: "portugués", brief: "«Em resumo»", ai: /(?<!\p{L})IA(?!\p{L})|intelig[êe]ncia artificial/iu, noAfirmar: /entrevist|aprovad[oa] por|revisad[oa] por/i },
  fr: { how: "«Comment nous le savons»", iaWord: "IA", name: "francés", brief: "«En bref»", ai: /(?<!\p{L})IA(?!\p{L})|intelligence artificielle/iu, noAfirmar: /entretien|interview|approuv[ée]+ par|valid[ée]+ par|relu par/i },
  de: { how: "«Woher wir das wissen»", iaWord: "KI", name: "alemán", brief: "«Kurz gesagt»", ai: /(?<!\p{L})KI(?!\p{L})|künstliche[nr]? Intelligenz/iu, noAfirmar: /Interview|genehmigt von|geprüft von|freigegeben von/i },
  it: { how: "«Come lo sappiamo»", iaWord: "IA", name: "italiano", brief: "«In breve»", ai: /(?<!\p{L})IA(?!\p{L})|intelligenza artificiale/iu, noAfirmar: /intervist|approvat[oa] da|revisionat[oa] da/i },
};
export const DAILY_LANGS: Lang[] = ["en", "pt", "fr", "de", "it"];

// REQ-3452
export function dailyEnProblems(p: Post, existing: Post[]): string[] {
  return dailyLangProblems(p, existing, "en");
}

// REQ-11521: misma estructura, enlaces y declaración de IA que la versión española, en cada idioma.
export function dailyLangProblems(p: Post, existing: Post[], lang: Lang): string[] {
  const R = RULES[lang];
  const e = p[lang];
  if (!e) return [`falta la versión en ${R.name} (${lang})`];
  const out: string[] = [];
  const brief = wordCount(plainText(e.enBreve));
  if (brief < 40 || brief > 80) out.push(`${R.name}: ${R.brief} debe tener de 40 a 80 palabras (tiene ${brief})`);
  if (e.sections.length !== p.sections.length) out.push(`${R.name}: debe tener las mismas ${p.sections.length} secciones que la versión en español (tiene ${e.sections.length})`);
  const datos = p.datos?.length ?? 0;
  if ((e.datos?.length ?? 0) !== datos) out.push(`${R.name}: debe traducir los ${datos} datos de la versión en español (tiene ${e.datos?.length ?? 0})`);
  if (p.visual) {
    const v = e.visual;
    const same = v && v.head.length === p.visual.head.length && v.rows.length === p.visual.rows.length && v.rows.every((r, i) => r.length === p.visual!.rows[i].length);
    if (!same) out.push(`${R.name}: la tabla debe tener las mismas columnas y filas que la versión en español`);
  }
  if ((p.faq?.length ?? 0) !== (e.faq?.length ?? 0)) out.push(`${R.name}: debe traducir las mismas preguntas frecuentes`);
  if (p.cover && !e.cover) out.push(`${R.name}: falta el alt de la portada`);
  const fotos = (p.imagenes ?? []).map((b) => b.fotos.length);
  const alts = (e.imagenes ?? []).map((b) => b.alts.length);
  if (fotos.length !== alts.length || fotos.some((n, i) => alts[i] !== n)) out.push(`${R.name}: cada foto necesita su alt en ${R.name} (mismos bloques y fotos)`);
  if (!R.ai.test(e.comoLoSabemos) || R.noAfirmar.test(e.comoLoSabemos)) out.push(`${R.name}: ${R.how} debe decir que se usó ${R.iaWord} y no afirmar entrevistas ni aprobaciones`);
  for (const t of [e.title, e.summary, e.targetTerm, e.comoLoSabemos, e.cta.label, ...e.sections.map((s) => s.h2), ...enTexts(e)]) {
    const m = EN_PROHIBIDAS.exec(t);
    if (m) out.push(`${R.name}: vocabulario prohibido: «${m[0]}»`);
  }
  const es = internal(esTexts(p));
  for (const h of internal(enTexts(e))) if (!es.has(h)) out.push(`${R.name}: enlace que no está en la versión en español: ${h}`);
  const others = existing.filter((x) => x.slug !== p.slug && x[lang]).map((x) => ({ term: x[lang]!.targetTerm, label: `${x.slug} (${lang})` }));
  const conflicts = termConflicts(e.targetTerm, others);
  if (conflicts.length) out.push(`${R.name}: término repetido o casi igual: ${conflicts.join(", ")}`);
  return [...new Set(out)];
}
