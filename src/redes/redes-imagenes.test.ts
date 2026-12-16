import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { runRedes } from "./run";
import { redesConfig, linkedinPostRequest, imagenDeInit, LI_MULTI } from "./lib/api";
import { socialPack, socialProblems, tagsFor, LI_PREGUNTA, HASHTAGS } from "./lib/textos";
import { laminaSvg, veloStops } from "./lib/laminas";
import { parsePost, type Post } from "@/blog/lib/schema";
import { PILLARS } from "@/blog/lib/pillars";

const SITE = "https://travelpuzzle.com.mx";
const eu01: Post = (() => { const r = parsePost(JSON.parse(readFileSync("docs/blog/ejemplos/2026-11-07-eu-01-requisitos-entrar-europa.json", "utf8"))); if (!r.ok) throw new Error(r.error); return r.post; })();
const on = { SOCIAL_LINKEDIN_ENABLED: "pagina", SOCIAL_FACEBOOK_ENABLED: "false", SOCIAL_INSTAGRAM_ENABLED: "false" };
const historial = { yaPublicadoEnRed: async () => false, registrar: async () => {} };
const res = (status: number, body: unknown) => ({ ok: status < 400, status, text: async () => JSON.stringify(body), arrayBuffer: async () => new ArrayBuffer(8), headers: { get: () => "urn:li:share:7" } });

describe("REQ-11440: hashtags del destino de la entrada", () => {
  it("REQ-11440: una entrada de Argentina no lleva #Europa; cada pilar activo tiene hashtags propios o genéricos", () => {
    const ar = { ...eu01, pillar: "argentina" } as Post;
    const li = socialPack(ar, SITE).linkedin;
    expect(li).not.toMatch(/#Europa|#ViajarAEuropa/);
    expect(li).toContain("#Argentina");
    for (const p of PILLARS) {
      const tags = tagsFor({ pillar: p.slug });
      expect(tags.length, p.slug).toBeGreaterThanOrEqual(2);
      if (p.slug !== "europa" && p.slug !== "free-tours") expect(tags.join(" "), p.slug).not.toMatch(/#Europa\b/);
    }
    expect(tagsFor({ pillar: "pilar-nuevo" }).join(" ")).not.toMatch(/#Europa/);
    expect(Object.keys(HASHTAGS)).toEqual(expect.arrayContaining(["argentina", "brasil", "chile", "ecuador", "caribe-mexicano"]));
  });
});

describe("REQ-11441: LinkedIn corto, con datos sin citas repetidas y pregunta", () => {
  it("REQ-11441: fuentes una sola vez, sin «(Fuente)» en cada viñeta, con pregunta y 3 hashtags; pasa las reglas del blog", () => {
    const pack = socialPack(eu01, SITE);
    const li = pack.linkedin;
    const bullets = li.split("\n").filter((l) => l.startsWith("• "));
    expect(bullets.length).toBeGreaterThanOrEqual(3);
    for (const b of bullets) expect(b).not.toMatch(/\([^)]*\)\s*\.?$/);
    expect(li.match(/^Fuente: /gm)?.length).toBe(1);
    expect(li).toContain(LI_PREGUNTA);
    expect(li.match(/#\p{L}[\p{L}\d]*/gu)).toHaveLength(3);
    expect(socialProblems(pack, eu01, SITE).filter((p) => p.startsWith("linkedin:"))).toEqual([]);
  });
});

describe("REQ-11442: LinkedIn publica las láminas como imágenes", () => {
  it("REQ-11442: con 2 o más imágenes el post es multiImage; con menos, tarjeta del enlace", () => {
    const c = { author: "urn:li:organization:1", token: "t", version: "202601" };
    const art = { url: "https://x", title: "T", description: "D" };
    const imgs = [{ id: "urn:li:image:a", altText: "a" }, { id: "urn:li:image:b", altText: "b" }];
    expect(linkedinPostRequest(c, "x", art, imgs).json.content).toEqual({ multiImage: { images: imgs } });
    expect(linkedinPostRequest(c, "x", art, imgs.slice(0, 1)).json.content).toHaveProperty("article");
    expect(LI_MULTI).toEqual({ min: 2, max: 20 });
    expect(imagenDeInit({ value: { uploadUrl: "https://up", image: "urn:li:image:z" } })).toEqual({ uploadUrl: "https://up", image: "urn:li:image:z" });
    expect(() => imagenDeInit({})).toThrow(/uploadUrl/);
  });

  it("REQ-11442: sube cada lámina (init → GET lámina → PUT) y publica con sus URNs", async () => {
    const llamadas: { url: string; method?: string; body?: unknown }[] = [];
    let n = 0;
    const r = await runRedes({
      post: eu01, siteUrl: SITE, config: redesConfig(on, { LINKEDIN_TOKEN: "tok", LINKEDIN_ORG_ID: "96123601" }), wait: async () => {}, historial,
      fetch: async (u, init) => {
        if (init?.method === "HEAD") return res(200, {});
        llamadas.push({ url: u, method: init?.method, body: init?.body });
        if (u.includes("/rest/images")) { n++; return res(200, { value: { uploadUrl: `https://up.linkedin/${n}`, image: `urn:li:image:${n}` } }); }
        return res(201, {});
      },
    });
    const laminas = r.laminas.length;
    expect(laminas).toBeGreaterThanOrEqual(2);
    expect(llamadas.filter((l) => l.url.includes("/rest/images"))).toHaveLength(laminas);
    expect(llamadas.filter((l) => l.method === "PUT").map((l) => l.url)).toEqual(Array.from({ length: laminas }, (_, i) => `https://up.linkedin/${i + 1}`));
    const post = JSON.parse(llamadas.find((l) => l.url.endsWith("/rest/posts"))!.body as string);
    expect(post.author).toBe("urn:li:organization:96123601");
    expect(post.content.multiImage.images.map((i: { id: string }) => i.id)).toEqual(Array.from({ length: laminas }, (_, i) => `urn:li:image:${i + 1}`));
    expect(r.resultados.find((x) => x.red === "linkedin")).toMatchObject({ estado: "publicado", detalle: expect.stringContaining(`con ${laminas} imágenes`) });
  });

  it("REQ-11442: si una imagen falla, el post sale igual con la tarjeta del enlace y lo dice", async () => {
    let post: { content: Record<string, unknown> } | null = null;
    const r = await runRedes({
      post: eu01, siteUrl: SITE, config: redesConfig(on, { LINKEDIN_TOKEN: "tok", LINKEDIN_ORG_ID: "96123601" }), wait: async () => {}, historial,
      fetch: async (u, init) => {
        if (init?.method === "HEAD") return res(200, {});
        if (u.includes("/rest/images")) return res(403, { message: "no" });
        if (u.endsWith("/rest/posts")) post = JSON.parse(init!.body as string);
        return res(201, {});
      },
    });
    expect(post!.content).toHaveProperty("article");
    expect(r.resultados.find((x) => x.red === "linkedin")).toMatchObject({ estado: "publicado", detalle: expect.stringContaining("sin imágenes") });
  });
});

describe("REQ-11443: láminas con la foto visible", () => {
  it("REQ-11443: el velo es ligero donde no hay texto (≤ 0.3) y oscuro donde va el texto (≥ 0.7)", () => {
    const portada = veloStops("portada");
    expect(Math.min(...portada.filter(([o]) => o <= 0.45).map(([, a]) => a))).toBeLessThanOrEqual(0.3);
    expect(portada[portada.length - 1][1]).toBeGreaterThanOrEqual(0.7);
    const dato = veloStops("dato");
    expect(dato[0][1]).toBeGreaterThanOrEqual(0.7);
    expect(Math.min(...dato.map(([, a]) => a))).toBeLessThanOrEqual(0.3);
    const svg = laminaSvg({ tipo: "dato", texto: "Dato de prueba con suficiente largo para la lámina.", fuente: "Fuente X", n: 1, de: 3, imagen: "/x", credito: "c" });
    expect(svg).toContain('stop-opacity="0.3"');
  });
});
