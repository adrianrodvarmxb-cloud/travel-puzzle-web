import { readFileSync } from 'node:fs';
// REQ-11761: página pilar como guía propia, con índice y guías de ciudad del destino.
import { describe, expect, it } from "vitest";
import { guidesIndexFor } from "@/destinations/guias";
import { GUIAS_PILAR } from "../content/pilares";
import { existsSync } from "node:fs";
import { loadPosts } from "../load";
import { fotoDelBlog, guiaDelPilar, guiasDelPilar } from "./pillar-guide";
import { PILLARS, pillarBySlug } from "./pillars";
import { pillarsWithPosts, postsDelPilar } from "./registry";
import { tocFor } from "./toc";

const PROHIBIDO = /\bgratis\b|gratuit|oferta|descuento|última oportunidad|últimos lugares|no te lo puedes perder|irresistible|garantizad|el mejor|los mejores|\bmiles de\b/i;
const guias = Object.entries(GUIAS_PILAR);
const texto = (slug: string) => { const g = GUIAS_PILAR[slug]; return [g.apertura ?? "", g.respuesta, ...g.sections.flatMap((s) => [s.h2, s.answer, ...(s.list ?? [])])]; };

describe("REQ-11761: guía propia de cada pilar", () => {
  it("REQ-11761: cada guía es de un pilar activo, trae índice y cumple la venta ética", () => {
    for (const [slug, g] of guias) {
      expect(pillarBySlug(slug)?.status, slug).toBe("activo");
      expect(tocFor(g.sections.map((s) => s.h2)).length, slug).toBeGreaterThanOrEqual(4);
      for (const t of texto(slug)) expect(t, t).not.toMatch(PROHIBIDO);
    }
  });
  it("REQ-11761: cada guía enlaza a páginas del sitio y todo precio en pesos del catálogo lleva su fecha", () => {
    for (const [slug] of guias) {
      expect(texto(slug).join(" "), slug).toMatch(/\]\(\/destinos\//);
      const g = GUIAS_PILAR[slug];
      for (const t of [g.respuesta, ...g.sections.map((s) => [s.answer, ...(s.list ?? [])].join(" "))]) if (/\$\d/.test(t)) expect(t, t).toMatch(/en diciembre de 2026/i);
    }
  });
  it("REQ-11798: el primer párrafo es el elegido por Adri, breve, con la cifra del catálogo y sin enlace", () => {
    for (const slug of ["europa", "china", "peru", "colombia", "argentina", "mexico"]) {
      const a = GUIAS_PILAR[slug].apertura ?? "";
      expect(a, slug).toMatch(/\d+ experiencias/);
      expect(a.length, slug).toBeLessThanOrEqual(170);
      expect(a, slug).not.toMatch(/\]\(/);
    }
    // Claudia solo confirmó haber recorrido China; en Perú, Colombia, Argentina y México no se afirma.
    expect(guias.filter(([, g]) => /Claudia ya recorrió/.test(g.apertura ?? "")).map(([s]) => s)).toEqual(["china"]);
  });
  it("REQ-11761: portada y fotos salen de artículos publicados, con archivo, texto alternativo, crédito y licencia", () => {
    const posts = loadPosts().filter((p) => !p.draft);
    for (const [slug, g] of guias) {
      const refs = [g.portada, ...g.sections.flatMap((s) => s.foto ?? [])];
      expect(refs.length, slug).toBeGreaterThanOrEqual(4);
      expect(new Set(refs).size, slug).toBe(refs.length);
      for (const r of refs) {
        const f = fotoDelBlog(r, posts);
        expect(f?.alt && f.credit && f.license?.url, r).toBeTruthy();
        expect(existsSync(`public/blog/img/${r}-1600.jpg`), r).toBe(true);
      }
    }
    expect(fotoDelBlog("no/existe", posts)).toBeNull();
  });
  it("REQ-11761: sin el OK de Adri y Claudia el texto solo se ve con borradores, y solo en español", () => {
    for (const [slug, g] of guias) {
      expect(guiaDelPilar(slug, "es", false)).toBe(g.aprobado ? g : null);
      expect(guiaDelPilar(slug, "es", true)).toBe(g);
      expect(guiaDelPilar(slug, "en", true)).toBeNull();
    }
    expect(guiaDelPilar("no-existe", "es", true)).toBeNull();
  });
  it("REQ-11761: las guías de ciudad son las del destino del pilar", () => {
    const index = guidesIndexFor("es");
    const de = (slug: string) => guiasDelPilar(pillarBySlug(slug)!, index).map((c) => c.href);
    expect(de("mexico")).toEqual(["/destinos/mx/ciudad-de-mexico#guia"]);
    expect(de("caribe-mexicano")).toContain("/destinos/mx/cancun#guia");
    expect(de("caribe-mexicano").join()).not.toMatch(/ciudad-de-mexico|puerto-escondido/);
    expect(de("europa").join()).toMatch(/\/fr\/paris/);
    for (const p of PILLARS.filter((x) => x.status === "activo" && x.slug !== "free-tours")) expect(de(p.slug).length, p.slug).toBeGreaterThan(0);
  });

  it("REQ-12050: la guía de free tours define, compara y enlaza primero lo que tiene costo; no nombra la marca", () => {
    const t = texto("free-tours").join("\n");
    expect(GUIAS_PILAR["free-tours"].respuesta).toMatch(/^Un free tour es/);
    expect(t).not.toMatch(/freetour|guruwalk|civitatis/i);
    expect(t.indexOf("desde $")).toBeGreaterThan(0);
    expect(t.indexOf("/tours?search=visita%20guiada")).toBeLessThan(t.indexOf("/la-primera-pieza"));
    expect(t.indexOf("**Visita guiada con costo:**")).toBeLessThan(t.indexOf("**Free tour:**"));
  });
  it("REQ-12050: el pilar existe con su guía aprobada o con artículos de free tour de cualquier destino", () => {
    const post = (pillar: string, mix: "pago" | "free") => ({ ...loadPosts()[0], pillar, mix });
    expect(postsDelPilar("free-tours", [post("mexico", "free"), post("mexico", "pago")])).toHaveLength(1);
    expect(postsDelPilar("mexico", [post("mexico", "free"), post("peru", "pago")])).toHaveLength(1);
    const conFree = pillarsWithPosts([post("mexico", "free")], "en").map((p) => p.slug);
    expect(conFree).toEqual(["mexico", "free-tours"]);
    expect(pillarsWithPosts([], "es").some((p) => p.slug === "free-tours")).toBe(GUIAS_PILAR["free-tours"].aprobado);
    expect(pillarsWithPosts([], "en")).toEqual([]);
  });

  it('REQ-11761: ningún artículo contradice el plazo del Check-Mig de Migración Colombia (72 h a 1 h antes)', () => {
    const diario = readFileSync('src/blog/content/diario.json', 'utf8');
    expect(diario).not.toMatch(/Check-?Mig[^."]{0,40}\b24\b/);
  });
});
