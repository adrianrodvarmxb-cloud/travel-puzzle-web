import { describe, expect, it } from "vitest";
import { linkedinPostRequest, redesConfig, autorDeUserinfo, autorDeMe, LINKEDIN_VERSION_DEFAULT } from "./api";
import { avisoTokenLinkedin } from "./linkedin-token";

const on = { SOCIAL_LINKEDIN_ENABLED: "true" };

describe("LinkedIn: perfil personal o página de empresa, y vigencia del token", () => {
  it("REQ-11217: con LINKEDIN_PERSON_ID (sin página) publica como urn:li:person", () => {
    const cfg = redesConfig(on, { LINKEDIN_PERSON_ID: "abc123", LINKEDIN_TOKEN: "tok" });
    expect(cfg.linkedin).toEqual({ mode: "auto", author: "urn:li:person:abc123", token: "tok", version: LINKEDIN_VERSION_DEFAULT });
    if (cfg.linkedin.mode !== "auto") throw new Error("debía quedar en auto");
    const r = linkedinPostRequest(cfg.linkedin, "Hola", { url: "https://t.mx/a", title: "T", description: "D" });
    expect(r.json.author).toBe("urn:li:person:abc123");
  });

  it("REQ-11217: con LINKEDIN_ORG_ID sigue publicando como la página (urn:li:organization)", () => {
    const cfg = redesConfig(on, { LINKEDIN_ORG_ID: "555", LINKEDIN_PERSON_ID: "abc123", LINKEDIN_TOKEN: "tok" });
    expect(cfg.linkedin).toMatchObject({ mode: "auto", author: "urn:li:organization:555" });
  });

  it("REQ-11217: solo con el token, el autor se resuelve al publicar (perfil de quien lo autorizó); sin token, manual", () => {
    expect(redesConfig(on, { LINKEDIN_TOKEN: "tok" }).linkedin).toEqual({ mode: "auto", author: null, token: "tok", version: LINKEDIN_VERSION_DEFAULT });
    expect(autorDeUserinfo({ sub: "aBc12" })).toBe("urn:li:person:aBc12");
    expect(() => autorDeUserinfo({ error: "x" })).toThrow(/openid y profile/);
    expect(redesConfig(on, { LINKEDIN_PERSON_ID: "abc" }).linkedin).toEqual({ mode: "manual", motivo: "faltan secretos: LINKEDIN_TOKEN" });
    expect(redesConfig({}, { LINKEDIN_PERSON_ID: "abc", LINKEDIN_TOKEN: "tok" }).linkedin).toEqual({ mode: "manual", motivo: "SOCIAL_LINKEDIN_ENABLED apagada" });
  });

  it("REQ-11231: con destino «pagina» y sin LINKEDIN_ORG_ID no publica en el perfil: queda manual", () => {
    const pag = { SOCIAL_LINKEDIN_ENABLED: "pagina" };
    expect(redesConfig(pag, { LINKEDIN_TOKEN: "tok" }).linkedin).toEqual({ mode: "manual", motivo: "faltan secretos: LINKEDIN_ORG_ID (destino: página)" });
    expect(redesConfig(pag, { LINKEDIN_TOKEN: "tok", LINKEDIN_ORG_ID: "555" }).linkedin).toMatchObject({ mode: "auto", author: "urn:li:organization:555" });
  });

  it("REQ-11217: avisa desde el día 50 que el token de 60 días vence, y cuando ya venció", () => {
    const hoy = new Date("2027-01-30T12:00:00Z");
    expect(avisoTokenLinkedin(undefined, hoy)).toBeNull();
    expect(avisoTokenLinkedin("no-es-fecha", hoy)).toBeNull();
    expect(avisoTokenLinkedin("2027-01-01", hoy)).toBeNull(); // 29 días
    expect(avisoTokenLinkedin("2026-12-10", hoy)).toBe("LinkedIn: el token vence en 9 días (lo generaste el 2026-12-10). Renuévalo con los pasos B5 de docs/redes/conexion.md.");
    expect(avisoTokenLinkedin("2026-11-30", hoy)).toBe("LinkedIn: el token ya venció (lo generaste el 2026-11-30). Renuévalo con los pasos B5 de docs/redes/conexion.md.");
  });
});

import { readFileSync } from "node:fs";
describe("REQ-11217: el workflow y los pasos del PO conocen el perfil y la fecha del token", () => {
  it("REQ-11217: redes-diario.yml pasa LINKEDIN_PERSON_ID (secreto) y LINKEDIN_TOKEN_FECHA (variable)", () => {
    const wf = readFileSync(".github/workflows/redes-diario.yml", "utf8");
    expect(wf).toContain("LINKEDIN_PERSON_ID: ${{ secrets.LINKEDIN_PERSON_ID }}");
    expect(wf).toContain("LINKEDIN_TOKEN_FECHA: ${{ vars.LINKEDIN_TOKEN_FECHA }}");
  });
  it("REQ-11217: docs/redes/conexion.md explica el perfil personal, w_member_social y la renovación", () => {
    const doc = readFileSync("docs/redes/conexion.md", "utf8");
    for (const k of ["`LINKEDIN_PERSON_ID`", "`LINKEDIN_TOKEN_FECHA`", "`w_member_social`", "Share on LinkedIn"]) expect(doc).toContain(k);
  });
});

import { runRedes } from "../run";
import { parsePost } from "@/blog/lib/schema";
describe("REQ-11217: publicación en el perfil (runRedes con fetch simulado de la red, no de la lógica)", () => {
  const post = (() => { const r = parsePost(JSON.parse(readFileSync("docs/blog/ejemplos/2026-11-07-eu-01-requisitos-entrar-europa.json", "utf8"))); if (!r.ok) throw new Error(r.error); return r.post; })();
  const res = (status: number, body: unknown) => ({ ok: status < 400, status, text: async () => JSON.stringify(body), headers: { get: () => "urn:li:share:9" } });
  const historial = { yaPublicadoEnRed: async () => false, registrar: async () => {} };

  it("REQ-11217: solo con el token lee userinfo y publica como urn:li:person del sub", async () => {
    const cuerpos: { url: string; body?: string; auth?: string }[] = [];
    const r = await runRedes({
      post, siteUrl: "https://travelpuzzle.com.mx", config: redesConfig(on, { LINKEDIN_TOKEN: "tok" }), wait: async () => {}, historial,
      fetch: async (u, init) => {
        if (init?.method === "HEAD") return res(200, {});
        if (u.includes("/rest/images")) return res(500, {}); // REQ-11442: imágenes aparte (ver redes-imagenes.test.ts)
        cuerpos.push({ url: u, body: init?.body as string | undefined, auth: init?.headers?.Authorization });
        if (u.endsWith("/v2/userinfo")) return res(200, { sub: "aBc12" });
        return res(201, {});
      },
    });
    expect(cuerpos.map((c) => c.url)).toEqual(["https://api.linkedin.com/v2/userinfo", "https://api.linkedin.com/rest/posts"]);
    expect(cuerpos[0].auth).toBe("Bearer tok");
    expect(JSON.parse(cuerpos[1].body!).author).toBe("urn:li:person:aBc12");
    expect(r.resultados.find((x) => x.red === "linkedin")).toMatchObject({ estado: "publicado" });
  });

  it("REQ-11217: sin OpenID (solo r_basicprofile), userinfo falla y el autor sale de /v2/me", async () => {
    expect(autorDeMe({ id: "Zz9" })).toBe("urn:li:person:Zz9");
    expect(() => autorDeMe({})).toThrow(/r_basicprofile/);
    const cuerpos: { url: string; body?: string }[] = [];
    const r = await runRedes({
      post, siteUrl: "https://travelpuzzle.com.mx", config: redesConfig(on, { LINKEDIN_TOKEN: "tok" }), wait: async () => {}, historial,
      fetch: async (u, init) => {
        if (init?.method === "HEAD") return res(200, {});
        if (u.includes("/rest/images")) return res(500, {}); // REQ-11442: imágenes aparte (ver redes-imagenes.test.ts)
        cuerpos.push({ url: u, body: init?.body as string | undefined });
        if (u.endsWith("/v2/userinfo")) return res(403, { message: "Not enough permissions" });
        if (u.endsWith("/v2/me")) return res(200, { id: "Zz9", localizedFirstName: "A" });
        return res(201, {});
      },
    });
    expect(cuerpos.map((c) => c.url)).toEqual(["https://api.linkedin.com/v2/userinfo", "https://api.linkedin.com/v2/me", "https://api.linkedin.com/rest/posts"]);
    expect(JSON.parse(cuerpos[2].body!).author).toBe("urn:li:person:Zz9");
    expect(r.resultados.find((x) => x.red === "linkedin")).toMatchObject({ estado: "publicado" });
  });

  it("REQ-11217: si userinfo y /v2/me fallan (token vencido o sin permisos), LinkedIn queda en fallo con el motivo y no publica", async () => {
    const posts: string[] = [];
    const r = await runRedes({
      post, siteUrl: "https://travelpuzzle.com.mx", config: redesConfig(on, { LINKEDIN_TOKEN: "tok" }), wait: async () => {}, historial,
      fetch: async (u, init) => {
        if (init?.method === "HEAD") return res(200, {});
        if (u.endsWith("/v2/userinfo") || u.endsWith("/v2/me")) return res(401, { message: "Invalid access token" });
        posts.push(u); return res(201, {});
      },
    });
    expect(posts).toEqual([]);
    expect(r.resultados.find((x) => x.red === "linkedin")).toMatchObject({ estado: "fallo", detalle: expect.stringMatching(/userinfo HTTP 401.*me HTTP 401/) });
  });
});
