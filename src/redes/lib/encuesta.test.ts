import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { runRedes } from "../run";
import { redesConfig } from "./api";
import { piezaEncuesta, soloRedes } from "./encuesta";

const SITE = "https://travelpuzzle.com.mx";
const cfg = redesConfig({ SOCIAL_LINKEDIN_ENABLED: "pagina", SOCIAL_FACEBOOK_ENABLED: "true", SOCIAL_INSTAGRAM_ENABLED: "true" }, { META_PAGE_ID: "1", META_PAGE_TOKEN: "t", META_IG_USER_ID: "2", LINKEDIN_ORG_ID: "3", LINKEDIN_TOKEN: "l" });
const correr = async (redes: string, ya = false) => {
  const pedidos: { url: string; body: string }[] = [];
  const registradas: string[] = [];
  const r = await runRedes({
    suelta: piezaEncuesta(SITE), siteUrl: SITE, config: soloRedes(cfg, redes), wait: async () => {}, espera: { intentos: 1, pausaMs: 0 },
    historial: { yaPublicadoEnRed: async () => ya, registrar: async (red) => { registradas.push(red); } },
    fetch: async (url, init) => {
      if (init?.method === "POST") pedidos.push({ url, body: String(init.body) });
      const json = url.includes("initializeUpload") ? { value: { uploadUrl: "https://sube.test/1", image: "urn:li:image:1" } } : { access_token: "PAGE", id: "9" };
      return { ok: true, status: 200, text: async () => JSON.stringify(json), arrayBuffer: async () => new ArrayBuffer(1), headers: { get: () => "urn:li:share:9" } };
    },
  });
  return { r, pedidos, registradas };
};

describe("REQ-11907: invitación a la encuesta en redes", () => {
  it("REQ-11907: Facebook sale como foto con el texto aprobado y su enlace medido; LinkedIn, con la misma imagen", async () => {
    const { r, pedidos, registradas } = await correr("facebook,linkedin");
    expect(r.resultados.map((x) => [x.red, x.estado])).toEqual([["linkedin", "publicado"], ["facebook", "publicado"], ["instagram", "manual"]]);
    const foto = new URLSearchParams(pedidos.find((p) => p.url.endsWith("/photos"))!.body);
    expect(foto.get("url")).toBe(`${SITE}/encuesta/invitacion.jpg`);
    expect(foto.get("message")).toContain(`${SITE}/encuesta?utm_source=facebook`);
    const li = JSON.parse(pedidos.find((p) => p.url.endsWith("/rest/posts"))!.body);
    expect(li.author).toBe("urn:li:organization:3");
    expect(li.content.media.id).toBe("urn:li:image:1");
    expect(registradas).toEqual(["linkedin", "facebook"]);
  });
  it("REQ-11907: si ya salió, no se repite", async () => {
    const { pedidos } = await correr("facebook,linkedin,instagram", true);
    expect(pedidos).toEqual([]);
  });
  it("REQ-11907: la imagen existe en el sitio y cada texto lleva el crédito", () => {
    expect(existsSync("public/encuesta/invitacion.jpg")).toBe(true);
    for (const t of Object.values(piezaEncuesta(SITE).textos)) expect(t).toMatch(/Foto: Gabriella Clare Marino \/ Unsplash$/);
  });
});
